"use server";

import prisma from "@/lib/prisma";
import { auth0 } from "@/lib/auth0";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import type { ViewType as PrismaViewType } from "@prisma/client";
import { stringifyCsv } from "@/lib/csv";

const VIEW_TYPES = ["KANBAN", "CHART", "TABLE", "CALENDAR"] as const;
const OBJECT_ID_PATTERN = /^[\da-f]{24}$/i;

export type ViewType = PrismaViewType;

export type ViewMutationInput = {
  objectId: string;
  name: string;
  viewType: ViewType;
  fieldIds: string[];
  fieldId: string;
  columnOrder?: string[];
  cardOrder?: Record<string, string[]>;
};

// READ actions
export async function getUsers() {
  try {
    const users = await prisma.user.findMany({
      // orderBy: {
      //   createdAt: "desc",
      // },
    });

    // revalidatePath("/users");

    return users;
  } catch (error: unknown) {
    throw new Error((error as Error).message);
  }
}

type CreateObjectInput = {
  name?: string;
  fields?: { name: string }[];
  color?: string;
};

async function getOrCreateAuthenticatedUser() {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();
  const auth0id = session?.user?.sub;

  if (!email || !auth0id) {
    return null;
  }

  const userByAuth0Id = await prisma.user.findFirst({ where: { auth0id } });
  if (userByAuth0Id) {
    return userByAuth0Id;
  }

  const userByEmail = await prisma.user.findUnique({ where: { email } });
  if (userByEmail) {
    if (userByEmail.auth0id && userByEmail.auth0id !== auth0id) {
      return null;
    }
    return prisma.user.update({
      where: { id: userByEmail.id },
      data: { auth0id },
    });
  }

  return prisma.user.create({
    data: {
      email,
      username: email,
      name: session.user.name ?? "Imported User",
      auth0id,
    },
  });
}

export async function getCurrentUserProfile() {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    name: user.name,
  };
}

export async function updateCurrentUserProfile({
  username,
  name,
}: {
  username: string;
  name: string;
}) {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    return {
      ok: false as const,
      error: "You must be logged in to edit your profile.",
    };
  }

  const normalizedUsername = username.trim().toLowerCase();
  if (!normalizedUsername) {
    return { ok: false as const, error: "Username is required." };
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      username: { equals: normalizedUsername, mode: "insensitive" },
      id: { not: user.id },
    },
    select: { id: true },
  });
  if (existingUser) {
    return { ok: false as const, error: "That username is already taken." };
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      username: normalizedUsername,
      name: name.trim() || null,
    },
  });

  revalidatePath("/profile");
  return {
    ok: true as const,
    profile: {
      username: updatedUser.username ?? "",
      name: updatedUser.name ?? "",
    },
  };
}

export async function createObject({
  input = {},
}: {
  input: CreateObjectInput;
}) {
  try {
    const user = await getOrCreateAuthenticatedUser();
    if (!user) {
      throw new Error("Unauthorized");
    }

    const object = await prisma.object.create({
      data: {
        name: input.name?.trim() || "Untitled object",
        userId: user.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        color: input?.color || "blue",
        fields: undefined,
        // input.fields?.length
        //   ? {
        //       create: input.fields.map((field) => ({
        //         name: field.name,
        //       })),
        //     }
        //   : undefined,
      },
      include: {
        fields: true,
      },
    });

    revalidatePath("/objects");
    return object;
  } catch (error) {
    console.error("createObject error:", error);
    throw new Error("Failed to create object");
  }
}

type UpdateObjectInput = {
  name?: string;
  color?: string | null;
};

export async function updateObject({
  objectId,
  input = {},
}: {
  objectId: string;
  input: UpdateObjectInput;
}) {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!input.name?.trim() && input.color === undefined) {
    throw new Error("No updates provided");
  }

  const object = await prisma.object.update({
    where: {
      id: objectId,
      userId: user.id,
    },
    data: {
      name: input.name?.trim() || undefined,
      color: input.color,
      // fields:
      //   input.fields === undefined
      //     ? undefined
      //     : {
      //         deleteMany: {},
      //         create: input.fields.map((field) => ({ name: field.name })),
      //       },
    },
    include: {
      fields: true,
    },
  });

  revalidatePath("/objects");
  revalidatePath(`/objects/${objectId}`);
  revalidatePath("/fields");
  revalidatePath("/views");
  return object;
}

export async function updateObjectFields({
  objectId,
  fields,
}: {
  objectId: string;
  fields: {
    id?: string;
    name: string;
    fieldType?:
      | "TEXT"
      | "LONGTEXT"
      | "DATE"
      | "DATETIME"
      | "DAYOFYEAR"
      | "SELECT"
      | "MULTISELECT"
      | "ROUNDNUMBER"
      | "DECIMALNUMBER";
    options?: string[];
    canEdit?: boolean;
    visible?: boolean;
  }[];
}) {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new Error("Unauthorized");
  }

  const ownedObject = await prisma.object.findFirst({
    where: { id: objectId, userId: user.id },
    select: { id: true },
  });

  if (!ownedObject) {
    throw new Error("Object not found");
  }

  const existingFields = await prisma.field.findMany({
    where: { objectId },
    select: { id: true },
  });
  const existingIds = new Set(existingFields.map((field) => field.id));
  const retainedIds = new Set<string>();

  for (const field of fields) {
    if (!field.id) {
      continue;
    }
    if (!existingIds.has(field.id) || retainedIds.has(field.id)) {
      throw new Error("Invalid field ID");
    }
    retainedIds.add(field.id);
  }

  for (const field of fields) {
    const data = {
      name: field.name,
      fieldType: field.fieldType ?? "TEXT",
      options: field.options ?? [],
      canEdit: field.canEdit ?? true,
      visible: field.visible ?? true,
    };

    if (field.id) {
      await prisma.field.update({
        where: { id: field.id },
        data,
      });
    } else {
      await prisma.field.create({
        data: { ...data, objectId },
      });
    }
  }

  const removedIds = existingFields
    .filter((field) => !retainedIds.has(field.id))
    .map((field) => field.id);

  if (removedIds.length > 0) {
    const removedIdSet = new Set(removedIds);
    const views = await prisma.view.findMany({
      where: { objectId },
      select: { id: true, fieldId: true, config: true },
    });

    for (const view of views) {
      if (view.fieldId && removedIdSet.has(view.fieldId)) {
        await prisma.view.delete({ where: { id: view.id } });
        continue;
      }

      const config = view.config;
      if (config && typeof config === "object" && !Array.isArray(config)) {
        const configuredFieldIds = config.fieldIds;
        if (Array.isArray(configuredFieldIds)) {
          const retainedFieldIds = configuredFieldIds.filter(
            (fieldId): fieldId is string =>
              typeof fieldId === "string" && !removedIdSet.has(fieldId),
          );
          if (retainedFieldIds.length !== configuredFieldIds.length) {
            await prisma.view.update({
              where: { id: view.id },
              data: {
                config: { ...config, fieldIds: retainedFieldIds },
              },
            });
          }
        }
      }
    }

    await prisma.field.deleteMany({
      where: { objectId, id: { in: removedIds } },
    });
  }

  const object = await prisma.object.findUnique({
    where: { id: objectId },
    include: { fields: true },
  });

  if (!object) {
    throw new Error("Object not found");
  }

  revalidatePath("/objects");
  revalidatePath(`/objects/${objectId}`);
  revalidatePath("/fields");
  return object;
}

type RecordFieldType =
  | "TEXT"
  | "LONGTEXT"
  | "DATE"
  | "DATETIME"
  | "DAYOFYEAR"
  | "SELECT"
  | "MULTISELECT"
  | "ROUNDNUMBER"
  | "DECIMALNUMBER";

type RecordFieldInputValue = string | string[] | number | null;

const RECORD_VALUE_KEYS: Record<RecordFieldType, string> = {
  TEXT: "text_value",
  LONGTEXT: "longtext_value",
  DATE: "date_value",
  DATETIME: "datetime_value",
  DAYOFYEAR: "dayofyear_value",
  SELECT: "select_value",
  MULTISELECT: "multiselect_value",
  ROUNDNUMBER: "roundnumber_value",
  DECIMALNUMBER: "decimalnumber_value",
};

function normalizeRecordFieldValue(
  fieldType: RecordFieldType,
  options: string[],
  input: RecordFieldInputValue | undefined,
): RecordFieldInputValue {
  switch (fieldType) {
    case "TEXT":
    case "LONGTEXT":
    case "DATE":
    case "DATETIME":
    case "DAYOFYEAR":
    case "SELECT": {
      const value = input ?? "";
      if (typeof value !== "string") {
        throw new Error("Invalid field value");
      }
      if (fieldType === "DAYOFYEAR" && value && !isValidDayOfYear(value)) {
        throw new Error("Invalid month and day value");
      }
      if (fieldType === "SELECT" && value && !options.includes(value)) {
        throw new Error("Invalid select option");
      }
      return value;
    }
    case "MULTISELECT": {
      const value = input ?? [];
      if (
        !Array.isArray(value) ||
        !value.every((option) => typeof option === "string") ||
        value.some((option) => !options.includes(option))
      ) {
        throw new Error("Invalid multiselect options");
      }
      return value;
    }
    case "ROUNDNUMBER":
    case "DECIMALNUMBER": {
      if (input === null || input === undefined || input === "") {
        return null;
      }
      if (typeof input !== "number" || !Number.isFinite(input)) {
        throw new Error("Invalid number value");
      }
      return input;
    }
  }
}

const MAX_IMPORTED_RECORDS = 100;
const IMPORT_STATUS_HEADER = "Import status";

function sanitizeCsvValue(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function isValidDayOfYear(value: string) {
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) {
    return false;
  }
  const date = new Date(`2000-${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(5, 10) === value
  );
}

function validateImportedField(
  field: { fieldType: RecordFieldType; options: string[] },
  rawValue: string,
): { value: RecordFieldInputValue; error?: string } {
  const value = sanitizeCsvValue(rawValue);

  switch (field.fieldType) {
    case "TEXT":
    case "LONGTEXT":
      return { value };
    case "DATE":
      return !value || isValidDate(value)
        ? { value }
        : { value, error: "must be a valid YYYY-MM-DD date" };
    case "DAYOFYEAR":
      return !value || isValidDayOfYear(value)
        ? { value }
        : { value, error: "must be a valid MM-DD month and day" };
    case "DATETIME": {
      if (!value) {
        return { value };
      }
      const datePart = value.slice(0, 10);
      const isDateTime =
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(
          value,
        ) && isValidDate(datePart);
      return isDateTime && !Number.isNaN(Date.parse(value))
        ? { value }
        : { value, error: "must be a valid ISO date and time" };
    }
    case "SELECT":
      return !value || field.options.includes(value)
        ? { value }
        : { value, error: `must match an option: ${field.options.join(", ")}` };
    case "MULTISELECT": {
      const values = value ? value.split(";").map(sanitizeCsvValue) : [];
      const invalidOption = values.find(
        (option) => !option || !field.options.includes(option),
      );
      return invalidOption
        ? {
            value: values,
            error: `contains an invalid option: ${invalidOption}`,
          }
        : { value: values };
    }
    case "ROUNDNUMBER":
    case "DECIMALNUMBER": {
      if (!value) {
        return { value: null };
      }
      const number = Number(value);
      return Number.isFinite(number)
        ? { value: number }
        : { value, error: "must be a finite number" };
    }
  }
}

function buildImportStatusCsv(
  headers: string[],
  rows: string[][],
  statuses: string[],
) {
  const statusIndexes = new Set(
    headers.flatMap((header, index) =>
      header.trim().toLowerCase() === IMPORT_STATUS_HEADER.toLowerCase()
        ? [index]
        : [],
    ),
  );
  const cleanHeaders = headers.filter((_, index) => !statusIndexes.has(index));
  const cleanRows = rows.map((row) =>
    row.filter((_, index) => !statusIndexes.has(index)),
  );

  return stringifyCsv([
    [...cleanHeaders, IMPORT_STATUS_HEADER],
    ...cleanRows.map((row, index) => [
      ...row,
      statuses[index] ?? "ERROR: row could not be validated",
    ]),
  ]);
}

export async function importRecordsFromCsv({
  objectId,
  headers,
  rows,
}: {
  objectId: string;
  headers: string[];
  rows: string[][];
}): Promise<
  | { ok: true; importedCount: number }
  | { ok: false; invalidFieldCount: number; message: string; csv: string }
> {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();
  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (
    !Array.isArray(headers) ||
    !Array.isArray(rows) ||
    headers.length === 0 ||
    headers.length > 250 ||
    !headers.every((header) => typeof header === "string") ||
    rows.length === 0 ||
    rows.some(
      (row) =>
        !Array.isArray(row) ||
        row.length > headers.length ||
        row.some((value) => typeof value !== "string"),
    )
  ) {
    throw new Error("Invalid CSV data");
  }

  const object = await prisma.object.findFirst({
    where: { id: objectId, userId: user.id },
    include: { fields: true },
  });
  if (!object) {
    throw new Error("Object not found");
  }

  const importableFields = object.fields.filter(
    (field) => field.visible && field.canEdit,
  );
  const statusIndexes = new Set(
    headers.flatMap((header, index) =>
      header.trim().toLowerCase() === IMPORT_STATUS_HEADER.toLowerCase()
        ? [index]
        : [],
    ),
  );
  const indexesByHeader = new Map<string, number[]>();
  headers.forEach((header, index) => {
    if (statusIndexes.has(index)) {
      return;
    }
    const normalized = header.trim().toLowerCase();
    indexesByHeader.set(normalized, [
      ...(indexesByHeader.get(normalized) ?? []),
      index,
    ]);
  });

  const expectedHeaders = [
    "record name",
    ...importableFields.map((field) => field.name.trim().toLowerCase()),
  ];
  const missingHeaders = expectedHeaders.filter(
    (header) => !indexesByHeader.has(header),
  );
  const duplicateHeaders = [...indexesByHeader.entries()]
    .filter(([, indexes]) => indexes.length > 1)
    .map(([header]) => header);
  const unknownHeaders = [...indexesByHeader.keys()].filter(
    (header) => !expectedHeaders.includes(header),
  );

  if (rows.length > MAX_IMPORTED_RECORDS) {
    const statuses = rows.map(() => "ERROR: maximum of 100 records per upload");
    return {
      ok: false,
      invalidFieldCount: 0,
      message: `This CSV contains ${rows.length} records; the maximum is ${MAX_IMPORTED_RECORDS}.`,
      csv: buildImportStatusCsv(headers, rows, statuses),
    };
  }

  const normalizedRows: {
    name: string;
    objectId: string;
    fields: Prisma.InputJsonValue;
  }[] = [];
  const rowErrors: string[][] = [];

  for (const row of rows) {
    const errors: string[] = [];
    if (row.length !== headers.length) {
      errors.push("row has a different number of columns than the header");
    }
    for (const header of missingHeaders) {
      errors.push(`missing required column: ${header}`);
    }
    for (const header of duplicateHeaders) {
      errors.push(`duplicate column: ${header}`);
    }
    for (const header of unknownHeaders) {
      errors.push(`unknown column: ${header}`);
    }

    const nameIndex = indexesByHeader.get("record name")?.[0];
    const recordName =
      nameIndex === undefined ? "" : sanitizeCsvValue(row[nameIndex] ?? "");
    if (!recordName) {
      errors.push("record name is required");
    }

    const recordFields: Record<string, Prisma.InputJsonValue> = {};
    for (const field of object.fields) {
      const fieldType = field.fieldType as RecordFieldType;
      const index = indexesByHeader.get(field.name.trim().toLowerCase())?.[0];
      const result =
        field.visible && field.canEdit
          ? validateImportedField(
              { fieldType, options: field.options },
              index === undefined ? "" : (row[index] ?? ""),
            )
          : {
              value: normalizeRecordFieldValue(
                fieldType,
                field.options,
                undefined,
              ),
            };
      if (result.error) {
        errors.push(`${field.name}: ${result.error}`);
      }
      recordFields[field.id] = {
        field_id: field.id,
        field_name: field.name,
        field_type: fieldType,
        [RECORD_VALUE_KEYS[fieldType]]: result.value,
        computed_value: result.value,
      } as Prisma.InputJsonValue;
    }

    rowErrors.push(errors);
    if (errors.length === 0) {
      normalizedRows.push({
        name: recordName,
        objectId,
        fields: recordFields,
      });
    }
  }

  const invalidFieldCount = rowErrors.reduce(
    (total, errors) => total + errors.length,
    0,
  );
  if (invalidFieldCount > 0) {
    const statuses = rowErrors.map((errors) =>
      errors.length === 0 ? "OK" : `ERROR: ${errors.join("; ")}`,
    );
    return {
      ok: false,
      invalidFieldCount,
      message: `${invalidFieldCount} field value${invalidFieldCount === 1 ? " was" : "s were"} missing or incorrect. No records were imported.`,
      csv: buildImportStatusCsv(headers, rows, statuses),
    };
  }

  if (normalizedRows.length > 0) {
    await prisma.record.createMany({ data: normalizedRows });
    revalidatePath(`/objects/${objectId}`);
    revalidatePath(`/records/${objectId}`);
    revalidatePath("/fields");
  }

  return { ok: true, importedCount: normalizedRows.length };
}

export async function createRecord({
  objectId,
  name,
  values,
}: {
  objectId: string;
  name: string;
  values: Record<string, RecordFieldInputValue>;
}) {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error("Unauthorized");
  }

  const recordName = name.trim();
  if (!recordName) {
    throw new Error("A record name is required");
  }

  const object = await prisma.object.findFirst({
    where: { id: objectId, userId: user.id },
    include: { fields: true },
  });
  if (!object) {
    throw new Error("Object not found");
  }

  const fieldIds = new Set(object.fields.map((field) => field.id));
  if (Object.keys(values).some((fieldId) => !fieldIds.has(fieldId))) {
    throw new Error("Invalid field ID");
  }

  const recordFields: Record<string, Prisma.InputJsonValue> = {};
  for (const field of object.fields) {
    const fieldType = field.fieldType as RecordFieldType;
    const input = field.visible && field.canEdit ? values[field.id] : undefined;
    const value = normalizeRecordFieldValue(fieldType, field.options, input);
    recordFields[field.id] = {
      field_id: field.id,
      field_name: field.name,
      field_type: fieldType,
      [RECORD_VALUE_KEYS[fieldType]]: value,
      computed_value: value,
    };
  }

  const record = await prisma.record.create({
    data: {
      name: recordName,
      objectId,
      fields: recordFields,
    },
    select: { id: true },
  });

  revalidatePath(`/objects/${objectId}`);
  revalidatePath(`/records/${objectId}`);
  revalidatePath("/fields");
  return record;
}

export async function getRecords(objectId: string, page = 1, pageSize = 10) {
  if (!Number.isInteger(page) || page < 1) {
    throw new Error("Invalid page");
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new Error("Invalid page size");
  }

  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error("Unauthorized");
  }

  const object = await prisma.object.findFirst({
    where: { id: objectId, userId: user.id },
    select: { id: true },
  });
  if (!object) {
    throw new Error("Object not found");
  }

  const where = { objectId };
  const [records, total] = await Promise.all([
    prisma.record.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.record.count({ where }),
  ]);

  return {
    records,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function updateRecord({
  objectId,
  recordId,
  name,
  values,
}: {
  objectId: string;
  recordId: string;
  name?: string;
  values: Record<string, RecordFieldInputValue>;
}) {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error("Unauthorized");
  }

  const recordName = name?.trim();
  if (name !== undefined && !recordName) {
    throw new Error("A record name is required");
  }

  const updatedRecord = await prisma.$transaction(async (transaction) => {
    const object = await transaction.object.findFirst({
      where: { id: objectId, userId: user.id },
      include: { fields: true },
    });
    if (!object) {
      throw new Error("Object not found");
    }

    const record = await transaction.record.findFirst({
      where: { id: recordId, objectId },
    });
    if (!record) {
      throw new Error("Record not found");
    }

    const editableFields = new Map(
      object.fields
        .filter((field) => field.visible && field.canEdit)
        .map((field) => [field.id, field]),
    );
    const recordFields: Record<string, Prisma.InputJsonValue> =
      record.fields &&
      typeof record.fields === "object" &&
      !Array.isArray(record.fields)
        ? (record.fields as unknown as Record<string, Prisma.InputJsonValue>)
        : {};
    const changeLogs: {
      objectId: string;
      recordId: string;
      fieldName: string;
      oldValue: string | null;
      newValue: string | null;
    }[] = [];

    if (recordName !== undefined && record.name !== recordName) {
      changeLogs.push({
        objectId,
        recordId,
        fieldName: "Name",
        oldValue: JSON.stringify(record.name),
        newValue: JSON.stringify(recordName),
      });
    }

    for (const [fieldId, input] of Object.entries(values)) {
      const field = editableFields.get(fieldId);
      if (!field) {
        throw new Error("Invalid field ID");
      }

      const fieldType = field.fieldType as RecordFieldType;
      const value = normalizeRecordFieldValue(fieldType, field.options, input);
      const currentValue = recordFields[fieldId];
      const currentField =
        currentValue &&
        typeof currentValue === "object" &&
        !Array.isArray(currentValue)
          ? (currentValue as Record<string, Prisma.InputJsonValue>)
          : {};
      const valueKey = RECORD_VALUE_KEYS[fieldType];
      const storedValue =
        currentField[valueKey] === undefined
          ? currentField.computed_value
          : currentField[valueKey];
      const oldValue =
        storedValue === undefined
          ? fieldType === "MULTISELECT"
            ? []
            : fieldType === "ROUNDNUMBER" || fieldType === "DECIMALNUMBER"
              ? null
              : ""
          : storedValue;

      if (JSON.stringify(oldValue) !== JSON.stringify(value)) {
        changeLogs.push({
          objectId,
          recordId,
          fieldName: field.name,
          oldValue: JSON.stringify(oldValue) ?? null,
          newValue: JSON.stringify(value) ?? null,
        });
      }

      recordFields[fieldId] = {
        ...currentField,
        field_id: field.id,
        field_name: field.name,
        field_type: fieldType,
        [valueKey]: value,
        computed_value: value,
      };
    }

    if (changeLogs.length > 0) {
      await transaction.changeLog.createMany({ data: changeLogs });
    }

    return transaction.record.update({
      where: { id: recordId },
      data: { name: recordName, fields: recordFields },
      select: { id: true },
    });
  });

  revalidatePath(`/objects/${objectId}`);
  revalidatePath(`/records/${objectId}`);
  revalidatePath(`/logs/${recordId}`);
  revalidatePath("/fields");
  return updatedRecord;
}

export async function getRecordChangeLogs(recordId: string) {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email || !/^[\da-f]{24}$/i.test(recordId)) {
    return null;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return null;
  }

  const record = await prisma.record.findFirst({
    where: { id: recordId },
  });
  if (!record) {
    return null;
  }

  const object = await prisma.object.findFirst({
    where: { id: record.objectId, userId: user.id },
    include: { fields: true },
  });
  if (!object) {
    return null;
  }

  const recordWithChangeLogs = await prisma.record.findFirst({
    where: { id: recordId, objectId: object.id },
    include: {
      changeLogs: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!recordWithChangeLogs) {
    return null;
  }

  return {
    record: recordWithChangeLogs,
    object,
    changeLogs: recordWithChangeLogs.changeLogs,
  };
}

export async function getObjectsWithViews() {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    return [];
  }

  return prisma.object.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
    include: {
      fields: { orderBy: { name: "asc" } },
      views: {
        orderBy: { name: "asc" },
        include: { field: true },
      },
    },
  });
}

async function getViewMutationData(userId: string, input: ViewMutationInput) {
  if (
    !input ||
    typeof input !== "object" ||
    typeof input.name !== "string" ||
    !input.name.trim() ||
    typeof input.objectId !== "string" ||
    !OBJECT_ID_PATTERN.test(input.objectId) ||
    !VIEW_TYPES.includes(input.viewType)
  ) {
    throw new Error("Invalid view details");
  }

  const object = await prisma.object.findFirst({
    where: { id: input.objectId, userId },
    select: { id: true },
  });
  if (!object) {
    throw new Error("Object not found");
  }

  let fieldId: string | null = null;
  let config: Prisma.InputJsonValue;

  if (input.viewType === "TABLE") {
    if (
      !Array.isArray(input.fieldIds) ||
      input.fieldIds.some(
        (id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id),
      ) ||
      new Set(input.fieldIds).size !== input.fieldIds.length ||
      input.fieldId
    ) {
      throw new Error("Invalid view fields");
    }

    const fields = await prisma.field.findMany({
      where: { objectId: object.id, id: { in: input.fieldIds } },
      select: { id: true },
    });
    if (fields.length !== input.fieldIds.length) {
      throw new Error("One or more selected fields do not belong to this object");
    }
    config = { fieldIds: input.fieldIds };
  } else if (input.viewType === "KANBAN") {
    if (
      !Array.isArray(input.fieldIds) ||
      input.fieldIds.some(
        (id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id),
      ) ||
      new Set(input.fieldIds).size !== input.fieldIds.length ||
      typeof input.fieldId !== "string" ||
      !OBJECT_ID_PATTERN.test(input.fieldId)
    ) {
      throw new Error("Invalid Kanban view fields");
    }

    const [fields, groupField] = await Promise.all([
      prisma.field.findMany({
        where: { objectId: object.id, id: { in: input.fieldIds } },
        select: { id: true },
      }),
      prisma.field.findFirst({
        where: { id: input.fieldId, objectId: object.id },
        select: {
          id: true,
          fieldType: true,
          options: true,
          canEdit: true,
          visible: true,
        },
      }),
    ]);
    if (fields.length !== input.fieldIds.length) {
      throw new Error("One or more selected card fields do not belong to this object");
    }
    if (
      !groupField ||
      groupField.fieldType !== "SELECT" ||
      !groupField.canEdit ||
      !groupField.visible
    ) {
      throw new Error("Kanban views require an editable, visible Select field");
    }

    const allowedColumns = [...new Set(groupField.options)];
    const requestedColumnOrder = input.columnOrder ?? allowedColumns;
    if (
      !Array.isArray(requestedColumnOrder) ||
      requestedColumnOrder.some(
        (column) =>
          typeof column !== "string" ||
          (column !== "" && !allowedColumns.includes(column)),
      ) ||
      new Set(requestedColumnOrder).size !== requestedColumnOrder.length
    ) {
      throw new Error("Invalid Kanban column order");
    }
    const columnOrder = [
      ...requestedColumnOrder,
      ...allowedColumns.filter(
        (column) => !requestedColumnOrder.includes(column),
      ),
      ...(requestedColumnOrder.includes("") ? [] : [""]),
    ];
    const cardOrder = input.cardOrder ?? {};
    if (!cardOrder || typeof cardOrder !== "object" || Array.isArray(cardOrder)) {
      throw new Error("Invalid Kanban card order");
    }
    const allowedColumnSet = new Set([...allowedColumns, ""]);
    const cardOrderEntries = Object.entries(cardOrder);
    if (
      cardOrderEntries.some(
        ([column, recordIds]) =>
          !allowedColumnSet.has(column) ||
          !Array.isArray(recordIds) ||
          recordIds.some(
            (recordId) =>
              typeof recordId !== "string" ||
              !OBJECT_ID_PATTERN.test(recordId),
          ),
      )
    ) {
      throw new Error("Invalid Kanban card order");
    }
    const orderedRecordIds = cardOrderEntries.flatMap(([, recordIds]) => recordIds);
    if (new Set(orderedRecordIds).size !== orderedRecordIds.length) {
      throw new Error("A record cannot appear in multiple Kanban columns");
    }
    const orderedRecords = await prisma.record.findMany({
      where: { objectId: object.id, id: { in: orderedRecordIds } },
      select: { id: true },
    });
    if (orderedRecords.length !== orderedRecordIds.length) {
      throw new Error("Kanban card order contains records from another object");
    }

    fieldId = groupField.id;
    config = {
      fieldId,
      fieldIds: input.fieldIds,
      columnOrder,
      cardOrder: Object.fromEntries(cardOrderEntries),
    };
  } else {
    if (
      !Array.isArray(input.fieldIds) ||
      input.fieldIds.length > 0 ||
      typeof input.fieldId !== "string" ||
      !OBJECT_ID_PATTERN.test(input.fieldId)
    ) {
      throw new Error("Select a field for this view");
    }

    const field = await prisma.field.findFirst({
      where: { id: input.fieldId, objectId: object.id },
      select: { id: true, fieldType: true },
    });
    const isNumericField =
      field?.fieldType === "ROUNDNUMBER" ||
      field?.fieldType === "DECIMALNUMBER";
    const isDateField =
      field?.fieldType === "DATE" ||
      field?.fieldType === "DATETIME" ||
      field?.fieldType === "DAYOFYEAR";
    const isValidField =
      input.viewType === "CALENDAR" ? isDateField : isNumericField;

    if (!field || !isValidField) {
      throw new Error(
        input.viewType === "CALENDAR"
          ? "Calendar views require a date, datetime, or day-of-year field"
          : "Chart and graph views require a round or decimal number field",
      );
    }

    fieldId = field.id;
    config = { fieldId: field.id };
  }

  return {
    name: input.name.trim(),
    objectId: object.id,
    viewType: input.viewType,
    fieldId,
    config,
  };
}

export async function updateKanbanConfig({
  viewId,
  columnOrder,
  cardOrder,
}: {
  viewId: string;
  columnOrder: string[];
  cardOrder: Record<string, string[]>;
}) {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  if (typeof viewId !== "string" || !OBJECT_ID_PATTERN.test(viewId)) {
    throw new Error("Invalid view ID");
  }

  const view = await prisma.view.findUnique({
    where: { id: viewId },
    include: { field: true },
  });
  if (!view || view.viewType !== "KANBAN" || !view.field) {
    throw new Error("Kanban view not found");
  }

  const object = await prisma.object.findFirst({
    where: { id: view.objectId, userId: user.id },
    select: { id: true },
  });
  if (!object) {
    throw new Error("Kanban view not found");
  }
  if (
    view.field.fieldType !== "SELECT" ||
    view.field.objectId !== view.objectId ||
    !view.field.canEdit ||
    !view.field.visible
  ) {
    throw new Error("Kanban field is not editable");
  }

  const allowedColumns = [...new Set(view.field.options)];
  const expectedColumnOrder = [...allowedColumns, ""];
  if (
    !Array.isArray(columnOrder) ||
    columnOrder.length !== expectedColumnOrder.length ||
    new Set(columnOrder).size !== columnOrder.length ||
    expectedColumnOrder.some((column) => !columnOrder.includes(column))
  ) {
    throw new Error("Invalid Kanban column order");
  }

  if (!cardOrder || typeof cardOrder !== "object" || Array.isArray(cardOrder)) {
    throw new Error("Invalid Kanban card order");
  }
  const allowedColumnSet = new Set(expectedColumnOrder);
  const cardOrderEntries = Object.entries(cardOrder);
  if (
    cardOrderEntries.some(
      ([column, recordIds]) =>
        !allowedColumnSet.has(column) ||
        !Array.isArray(recordIds) ||
        recordIds.some(
          (recordId) =>
            typeof recordId !== "string" ||
            !OBJECT_ID_PATTERN.test(recordId),
        ),
    )
  ) {
    throw new Error("Invalid Kanban card order");
  }
  const orderedRecordIds = cardOrderEntries.flatMap(([, recordIds]) => recordIds);
  if (new Set(orderedRecordIds).size !== orderedRecordIds.length) {
    throw new Error("A record cannot appear in multiple Kanban columns");
  }
  const orderedRecords = await prisma.record.findMany({
    where: { objectId: object.id, id: { in: orderedRecordIds } },
    select: { id: true },
  });
  if (orderedRecords.length !== orderedRecordIds.length) {
    throw new Error("Kanban card order contains records from another object");
  }

  const config = view.config;
  const storedConfig =
    config && typeof config === "object" && !Array.isArray(config)
      ? config
      : {};
  await prisma.view.update({
    where: { id: view.id },
    data: {
      config: {
        ...storedConfig,
        fieldId: view.field.id,
        columnOrder,
        cardOrder: Object.fromEntries(cardOrderEntries),
      },
    },
  });
  revalidatePath(`/view/${viewId}`);
}

export async function createView(input: ViewMutationInput) {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const data = await getViewMutationData(user.id, input);
  const view = await prisma.view.create({ data });
  revalidatePath("/views");
  return view;
}

export async function updateView(input: ViewMutationInput & { viewId: string }) {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  if (!input || typeof input !== "object") {
    throw new Error("Invalid view details");
  }
  const { viewId, ...viewInput } = input;
  if (typeof viewId !== "string" || !OBJECT_ID_PATTERN.test(viewId)) {
    throw new Error("Invalid view ID");
  }

  const existingView = await prisma.view.findUnique({
    where: { id: viewId },
    select: { id: true, objectId: true },
  });
  if (!existingView) {
    throw new Error("View not found");
  }

  const ownedObject = await prisma.object.findFirst({
    where: { id: existingView.objectId, userId: user.id },
    select: { id: true },
  });
  if (!ownedObject) {
    throw new Error("View not found");
  }

  const data = await getViewMutationData(user.id, viewInput);
  const view = await prisma.view.update({ where: { id: viewId }, data });
  revalidatePath("/views");
  revalidatePath(`/view/${viewId}`);
  return view;
}

export async function deleteView(viewId: string) {
  const user = await getOrCreateAuthenticatedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  if (typeof viewId !== "string" || !OBJECT_ID_PATTERN.test(viewId)) {
    throw new Error("Invalid view ID");
  }

  const view = await prisma.view.findUnique({
    where: { id: viewId },
    select: { id: true, objectId: true },
  });
  if (!view) {
    throw new Error("View not found");
  }

  const object = await prisma.object.findFirst({
    where: { id: view.objectId, userId: user.id },
    select: { id: true },
  });
  if (!object) {
    throw new Error("View not found");
  }

  await prisma.view.delete({ where: { id: view.id } });
  revalidatePath("/views");
  revalidatePath(`/view/${viewId}`);
}

export async function getView(viewId: string) {
  const user = await getOrCreateAuthenticatedUser();
  if (!user || typeof viewId !== "string" || !OBJECT_ID_PATTERN.test(viewId)) {
    return null;
  }

  const view = await prisma.view.findUnique({
    where: { id: viewId },
    include: { field: true },
  });
  if (!view) {
    return null;
  }

  const object = await prisma.object.findFirst({
    where: { id: view.objectId, userId: user.id },
    select: {
      id: true,
      name: true,
      fields: { orderBy: { name: "asc" } },
      records: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!object) {
    return null;
  }

  return { ...view, object };
}

export async function deleteObject(objectId: string) {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new Error("Unauthorized");
  }

  await prisma.$transaction(async (transaction) => {
    const object = await transaction.object.findFirst({
      where: {
        id: objectId,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!object) {
      throw new Error("Object not found");
    }

    await transaction.view.deleteMany({ where: { objectId } });
    await transaction.changeLog.deleteMany({ where: { objectId } });
    await transaction.record.deleteMany({ where: { objectId } });
    await transaction.field.deleteMany({ where: { objectId } });
    await transaction.object.delete({
      where: {
        id: objectId,
        userId: user.id,
      },
    });
  });

  revalidatePath("/objects");
  revalidatePath(`/objects/${objectId}`);
  revalidatePath("/views");
}

export async function getObjects(userEmail: string) {
  try {
    const email = await prisma.user.findMany({
      where: {
        email: userEmail,
      },
    });

    const user = email.pop();
    if (!user) {
      return [];
    }

    const objects = await prisma.object.findMany({
      where: {
        userId: user.id,
      },
    });
    return objects;
  } catch (error: unknown) {
    throw new Error((error as Error).message);
  }
}

export async function getObjectsWithRecentRecords() {
  const session = await auth0.getSession();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    return [];
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return [];
  }

  return prisma.object.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      fields: true,
      records: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });
}

export async function getObject(objectId: string) {
  try {
    const session = await auth0.getSession();
    const email = session?.user?.email?.toLowerCase();
    if (!email) {
      return null;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return null;
    }

    const object = await prisma.object.findFirst({
      where: {
        id: objectId,
        userId: user.id,
      },
      include: {
        fields: true,
      },
    });

    return object;
  } catch (error: unknown) {
    throw new Error((error as Error).message);
  }
}

export async function getFields(objectId: string) {
  try {
    const fields = await prisma.field.findMany({
      where: {
        objectId: objectId,
      },
      // orderBy: {
      //   createdAt: "desc",
      // },
    });

    return fields;
  } catch (error: unknown) {
    throw new Error((error as Error).message);
  }
}

export async function getAllFields(userId: string) {
  try {
    const fields = await prisma.field.findMany({
      where: {
        object: { userId },
      },
      // orderBy: {
      //   createdAt: "desc",
      // },
    });

    return fields;
  } catch (error: unknown) {
    throw new Error((error as Error).message);
  }
}
