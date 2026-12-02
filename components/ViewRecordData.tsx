import styled from "styled-components";
import type { getObject, getRecords } from "@/app/actions";

export type ViewRecordItem = Awaited<
  ReturnType<typeof getRecords>
>["records"][number];
export type ViewFieldItem = NonNullable<
  Awaited<ReturnType<typeof getObject>>
>["fields"][number];

const VALUE_KEYS: Record<ViewFieldItem["fieldType"], string> = {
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

const RecordDetails = styled.dl`
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 12px;
  margin: 0;

  dt {
    font-weight: 650;
  }

  dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
`;

const RecordDetailsBox = styled.div`
  box-sizing: border-box;
  min-width: 0;
  padding: 16px;
  border: 1px solid #ccc;
  border-radius: 8px;
  background: white;
  color: #17231d;
`;

export function getViewRecordFields(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, Record<string, unknown>>;
}

export function getViewRecordFieldValue(
  record: ViewRecordItem,
  field: ViewFieldItem,
) {
  const fieldValue = getViewRecordFields(record.fields)[field.id];
  if (!fieldValue || typeof fieldValue !== "object" || Array.isArray(fieldValue)) {
    return undefined;
  }
  return fieldValue[VALUE_KEYS[field.fieldType]] ?? fieldValue.computed_value;
}

export function formatViewRecordValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (Array.isArray(value)) {
    return value.map(String).join(", ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

export function ViewRecordDetails({
  record,
  fields,
}: {
  record: ViewRecordItem;
  fields: ViewFieldItem[];
}) {
  return (
    <RecordDetailsBox aria-label={`${record.name} record data`}>
      <h3>{record.name}</h3>
      <RecordDetails>
        {fields.map((field) => (
          <div key={field.id} style={{ display: "contents" }}>
            <dt>{field.name}</dt>
            <dd>{formatViewRecordValue(getViewRecordFieldValue(record, field))}</dd>
          </div>
        ))}
      </RecordDetails>
    </RecordDetailsBox>
  );
}
