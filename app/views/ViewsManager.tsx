"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styled from "styled-components";
import { FiBarChart2, FiCalendar, FiColumns, FiTable } from "react-icons/fi";
import { createView, deleteView, updateView } from "@/app/actions";
import type {
  getObjectsWithViews,
  ViewMutationInput,
  ViewType,
} from "@/app/actions";
import { getBackgroundForColor, theme } from "@/components/theme";
import {
  ObjectBox,
  StyledButton,
  StyledInput,
  StyledSelect,
} from "@/components/StyledBits";

type Objects = Awaited<ReturnType<typeof getObjectsWithViews>>;
type ObjectItem = Objects[number];
type ViewItem = ObjectItem["views"][number];
type FieldItem = ObjectItem["fields"][number];

const VIEW_TYPES: ViewType[] = ["TABLE", "KANBAN", "CHART", "CALENDAR"];

const ViewGroups = styled.div`
  display: grid;
  gap: 24px;
`;

const ViewGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 16px;
`;

const ViewBox = styled(ObjectBox)<{ $objectColor?: string | null }>`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 100%;
  cursor: pointer;
  margin: 0;
  border-color: rgba(0, 0, 102, 0.16);
  background-color: ${(p) =>
    p.$objectColor
      ? getBackgroundForColor(p.$objectColor.toLowerCase(), 0.72)
      : `color-mix(in srgb, ${theme.PRIMARY_800} 72%, transparent)`};
  box-shadow: ${theme.BOX_SHADOW.ELEVATION_2};
  backdrop-filter: blur(10px);
  transition:
    background-color 180ms ease,
    box-shadow 180ms ease,
    transform 180ms ease;

  &:hover {
    background-color: ${(p) =>
      p.$objectColor
        ? getBackgroundForColor(p.$objectColor.toLowerCase(), 0.84)
        : `color-mix(in srgb, ${theme.PRIMARY_800} 84%, transparent)`};
    box-shadow: ${theme.BOX_SHADOW.ELEVATION_3};
    transform: translateY(-2px);
  }
`;

const ViewLink = styled(Link)`
  color: inherit;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &::after {
    position: absolute;
    inset: 0;
    content: "";
    cursor: pointer;
  }

  &:focus-visible::after {
    border-radius: 12px;
    outline: 2px solid currentColor;
    outline-offset: 3px;
  }
`;

const ViewTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 20px;
  margin-bottom: 16px;

  h3 {
    font-size: 32px;
    margin: 18px 0;
  }
`;

const ViewTypeIconBox = styled.span`
  box-sizing: border-box;
  display: flex;
  flex: none;
  width: 48px;
  height: 48px;
  align-items: center;
  justify-content: center;
  border: 2px solid rgba(0, 0, 0, 0.1);
  border-radius: 50%;

  svg {
    width: 28px;
    height: 28px;
    color: inherit;
  }
`;

const ViewDetails = styled.dl`
  display: grid;
  grid-template-columns: minmax(80px, max-content) minmax(0, 1fr);
  gap: 8px 12px;
  margin: 16px 0;

  dt {
    min-width: 80px;
    font-family: monospace;
    font-size: 16px;
    font-weight: normal;
    opacity: 0.4;
  }

  dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }
`;

const ViewForm = styled.form`
  display: grid;
  max-width: 640px;

  label {
    display: grid;
    gap: 6px;
  }

  fieldset {
    display: grid;
    gap: 8px;
    margin: 0 0 16px;
    padding: 12px;
  }
`;

const FieldChoice = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  label {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  input {
    margin: 0;
  }
`;

const OrderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;

  button {
    min-width: 32px;
    padding: 4px 8px;
    border: 1px solid #999;
    border-radius: 4px;
    background: white;
    color: #222;
    cursor: pointer;
  }

  button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

const ActionRow = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;

  > * {
    margin: 0;
  }
`;

const getConfigRecord = (config: unknown): Record<string, unknown> => {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return {};
  }
  return config as Record<string, unknown>;
};

const getConfiguredFieldIds = (config: unknown) => {
  const record = getConfigRecord(config);
  return Array.isArray(record.fieldIds)
    ? record.fieldIds.filter(
        (fieldId): fieldId is string => typeof fieldId === "string",
      )
    : [];
};

const getConfiguredColumnOrder = (config: unknown) => {
  const columnOrder = getConfigRecord(config).columnOrder;
  return Array.isArray(columnOrder)
    ? columnOrder.filter(
        (column): column is string => typeof column === "string",
      )
    : [];
};

const getConfiguredCardOrder = (config: unknown) => {
  const cardOrder = getConfigRecord(config).cardOrder;
  if (!cardOrder || typeof cardOrder !== "object" || Array.isArray(cardOrder)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(cardOrder)
      .filter(
        (entry): entry is [string, string[]] =>
          Array.isArray(entry[1]) &&
          entry[1].every((recordId) => typeof recordId === "string"),
      )
      .map(([column, recordIds]) => [column, recordIds]),
  );
};

const getConfiguredFieldId = (view: ViewItem) => {
  const configFieldId = getConfigRecord(view.config).fieldId;
  return (
    view.fieldId ?? (typeof configFieldId === "string" ? configFieldId : "")
  );
};

const hasConfiguredFields = (viewType: ViewType) =>
  viewType === "TABLE" || viewType === "KANBAN";

const getEligibleFields = (fields: FieldItem[], viewType: ViewType) =>
  fields.filter((field) => {
    if (viewType === "KANBAN") {
      return field.fieldType === "SELECT" && field.canEdit && field.visible;
    }
    if (viewType === "CALENDAR") {
      return (
        field.fieldType === "DATE" ||
        field.fieldType === "DATETIME" ||
        field.fieldType === "DAYOFYEAR"
      );
    }
    if (viewType === "CHART") {
      return (
        field.fieldType === "ROUNDNUMBER" || field.fieldType === "DECIMALNUMBER"
      );
    }
    return true;
  });

const ViewCard = ({
  object,
  view,
  onEdit,
}: {
  object: ObjectItem;
  view: ViewItem;
  onEdit: () => void;
}) => {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const configFieldIds = getConfiguredFieldIds(view.config);
  const configuredFields = configFieldIds
    .map((fieldId) => object.fields.find((field) => field.id === fieldId))
    .filter((field): field is FieldItem => Boolean(field));
  const fieldLabel =
    view.field?.name ||
    configuredFields.map((field) => field.name).join(", ") ||
    "—";
  const config = getConfigRecord(view.config);
  const configLabel =
    view.viewType === "KANBAN"
      ? `Cards: ${
          configuredFields.map((field) => field.name).join(", ") || "No fields"
        }; Columns: ${
          getConfiguredColumnOrder(view.config).join(", ") || "No columns"
        }`
      : view.viewType === "TABLE"
        ? configuredFields.length > 0
          ? configuredFields
              .map((field, index) => `${index + 1}. ${field.name}`)
              .join(", ")
          : "No fields selected"
        : view.field?.name ||
          (typeof config.fieldId === "string"
            ? config.fieldId
            : "No field selected");
  const ViewTypeIcon = {
    TABLE: FiTable,
    KANBAN: FiColumns,
    CHART: FiBarChart2,
    CALENDAR: FiCalendar,
  }[view.viewType];

  const removeView = async () => {
    setIsDeleting(true);
    setError("");
    try {
      await deleteView(view.id);
      router.refresh();
    } catch (caughtError) {
      console.error("Could not delete view:", caughtError);
      setError(
        process.env.NODE_ENV === "development" && caughtError instanceof Error
          ? caughtError.message
          : "Could not delete view. Please try again.",
      );
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <ViewBox
      $objectColor={object.color}
      onClick={() => router.push(`/view/${view.id}`)}
    >
      <ViewTitle>
        <ViewTypeIconBox>
          <ViewTypeIcon aria-hidden="true" />
        </ViewTypeIconBox>
        <h3>{view?.name || "Untitled view"}</h3>
      </ViewTitle>
      <ViewDetails>
        <dt>Type</dt>
        <dd>{view.viewType}</dd>
        <dt>Object</dt>
        <dd>{object.name}</dd>
        <dt>Field</dt>
        <dd>{fieldLabel}</dd>
        <dt>Config</dt>
        <dd>{configLabel}</dd>
      </ViewDetails>
      <ActionRow>
        <StyledButton
          style={{ height: "54px", marginBottom: "12px" }}
          $btnclr="blue"
          onClick={() => router.push(`/view/${view.id}`)}
        >
          View
        </StyledButton>
        <StyledButton
          style={{ height: "54px", marginBottom: "12px" }}
          type="button"
          onClick={onEdit}
          disabled={isDeleting}
        >
          Edit
        </StyledButton>
        {!confirmingDelete ? (
          <StyledButton
            style={{ height: "54px", marginBottom: "12px" }}
            type="button"
            $btnclr="red"
            onClick={() => setConfirmingDelete(true)}
            disabled={isDeleting}
          >
            Delete
          </StyledButton>
        ) : (
          <>
            <span>Delete this view?</span>
            <StyledButton
              onClick={() => setConfirmingDelete(false)}
              disabled={isDeleting}
            >
              Cancel
            </StyledButton>
            <StyledButton
              $btnclr="red"
              onClick={removeView}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Confirm delete"}
            </StyledButton>
          </>
        )}
      </ActionRow>
      {error && <p role="alert">{error}</p>}
    </ViewBox>
  );
};

const ViewEditor = ({
  objects,
  view,
  onCancel,
  onSaved,
}: {
  objects: Objects;
  view?: ViewItem;
  onCancel?: () => void;
  onSaved?: () => void;
}) => {
  const router = useRouter();
  const initialObject = objects.find((object) => object.id === view?.objectId);
  const initialConfigFieldIds = getConfiguredFieldIds(view?.config).filter(
    (fieldId) => initialObject?.fields.some((field) => field.id === fieldId),
  );
  const initialColumnOrder = getConfiguredColumnOrder(view?.config);
  const initialCardOrder = getConfiguredCardOrder(view?.config);
  const [values, setValues] = useState<ViewMutationInput>({
    name: view?.name ?? "",
    objectId: view?.objectId ?? objects[0]?.id ?? "",
    viewType: view?.viewType ?? "TABLE",
    fieldIds: initialConfigFieldIds,
    fieldId: view ? getConfiguredFieldId(view) : "",
    columnOrder: initialColumnOrder,
    cardOrder: initialCardOrder,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const object = objects.find((item) => item.id === values.objectId);
  const fields = object?.fields ?? [];
  const eligibleFields = getEligibleFields(fields, values.viewType);

  const submitView = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) {
      return;
    }
    if (!values.name.trim()) {
      setError("View name is required.");
      setMessage("");
      return;
    }
    if (values.viewType !== "TABLE" && !values.fieldId) {
      setError(
        values.viewType === "KANBAN"
          ? "Select a Select field for the Kanban columns."
          : values.viewType === "CALENDAR"
            ? "Select a date, datetime, or day-of-year field."
            : "Select a round or decimal number field.",
      );
      setMessage("");
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");
    try {
      const input = {
        ...values,
        fieldIds: hasConfiguredFields(values.viewType) ? values.fieldIds : [],
        fieldId: values.viewType === "TABLE" ? "" : values.fieldId,
        columnOrder:
          values.viewType === "KANBAN" ? values.columnOrder : undefined,
        cardOrder: values.viewType === "KANBAN" ? values.cardOrder : undefined,
      };
      if (view) {
        await updateView({ ...input, viewId: view.id });
        onSaved?.();
      } else {
        await createView(input);
        setValues({
          name: "",
          objectId: values.objectId,
          viewType: "TABLE",
          fieldIds: [],
          fieldId: "",
          columnOrder: undefined,
          cardOrder: undefined,
        });
        setMessage("View created.");
      }
      router.refresh();
    } catch (caughtError) {
      console.error("Could not save view:", caughtError);
      setError(
        process.env.NODE_ENV === "development" && caughtError instanceof Error
          ? caughtError.message
          : "Could not save view. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const toggleField = (fieldId: string, checked: boolean) => {
    setValues((current) => ({
      ...current,
      fieldIds: checked
        ? [...current.fieldIds, fieldId]
        : current.fieldIds.filter((selectedId) => selectedId !== fieldId),
    }));
  };

  const moveField = (fieldId: string, offset: -1 | 1) => {
    setValues((current) => {
      const index = current.fieldIds.indexOf(fieldId);
      const targetIndex = index + offset;
      if (
        index < 0 ||
        targetIndex < 0 ||
        targetIndex >= current.fieldIds.length
      ) {
        return current;
      }
      const fieldIds = [...current.fieldIds];
      [fieldIds[index], fieldIds[targetIndex]] = [
        fieldIds[targetIndex],
        fieldIds[index],
      ];
      return { ...current, fieldIds };
    });
  };

  return (
    <ViewForm onSubmit={submitView}>
      <h3>{view ? "Edit view" : "Create view"}</h3>
      <label>
        View name
        <StyledInput
          value={values.name}
          onChange={(event) =>
            setValues((current) => ({ ...current, name: event.target.value }))
          }
          required
        />
      </label>
      <label>
        Object
        <StyledSelect
          value={values.objectId}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              objectId: event.target.value,
              fieldIds: [],
              fieldId: "",
              columnOrder: [],
              cardOrder: {},
            }))
          }
          required
        >
          <option value="" disabled>
            Select an object
          </option>
          {objects.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </StyledSelect>
      </label>
      <label>
        View type
        <StyledSelect
          value={values.viewType}
          onChange={(event) => {
            const viewType = VIEW_TYPES.find(
              (candidate) => candidate === event.target.value,
            );
            if (viewType) {
              setValues((current) => ({
                ...current,
                viewType,
                fieldIds: [],
                fieldId: "",
                columnOrder: [],
                cardOrder: {},
              }));
            }
          }}
        >
          {VIEW_TYPES.map((viewType) => (
            <option key={viewType} value={viewType}>
              {viewType}
            </option>
          ))}
        </StyledSelect>
      </label>

      {values.viewType === "KANBAN" && (
        <label>
          Kanban columns (Select field)
          <StyledSelect
            value={values.fieldId}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                fieldId: event.target.value,
                columnOrder: [],
                cardOrder: {},
              }))
            }
            required
          >
            <option value="">Select a field</option>
            {eligibleFields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.name}
              </option>
            ))}
          </StyledSelect>
          {eligibleFields.length === 0 && (
            <small>
              Add a visible, editable Select field with options to this object
              first.
            </small>
          )}
        </label>
      )}

      {hasConfiguredFields(values.viewType) ? (
        <fieldset>
          <legend>
            {values.viewType === "TABLE"
              ? "Table columns (use arrows to set order)"
              : "Fields to show on cards"}
          </legend>
          {fields.length === 0 ? (
            <p>This object has no fields yet.</p>
          ) : (
            fields.map((field) => {
              const index = values.fieldIds.indexOf(field.id);
              return (
                <FieldChoice key={field.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={index >= 0}
                      onChange={(event) =>
                        toggleField(field.id, event.target.checked)
                      }
                    />
                    {field.name} <small>({field.fieldType})</small>
                  </label>
                  {index >= 0 && (
                    <OrderActions>
                      <span>{index + 1}</span>
                      <button
                        type="button"
                        aria-label={`Move ${field.name} up`}
                        onClick={() => moveField(field.id, -1)}
                        disabled={index === 0}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${field.name} down`}
                        onClick={() => moveField(field.id, 1)}
                        disabled={index === values.fieldIds.length - 1}
                      >
                        Down
                      </button>
                    </OrderActions>
                  )}
                </FieldChoice>
              );
            })
          )}
        </fieldset>
      ) : (
        <label>
          {values.viewType === "CALENDAR"
            ? "Date, datetime, or day-of-year field"
            : "Round or decimal number field"}
          <StyledSelect
            value={values.fieldId}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                fieldId: event.target.value,
              }))
            }
            required
          >
            <option value="">Select a field</option>
            {eligibleFields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.name} ({field.fieldType})
              </option>
            ))}
          </StyledSelect>
          {eligibleFields.length === 0 && (
            <small>
              {values.viewType === "CALENDAR"
                ? "Add a date, datetime, or day-of-year field to this object first."
                : "Add a round or decimal number field to this object first."}
            </small>
          )}
        </label>
      )}

      <ActionRow>
        <StyledButton
          type="submit"
          $btnclr="green"
          disabled={isSaving || objects.length === 0}
        >
          {isSaving ? "Saving..." : view ? "Save changes" : "Create view"}
        </StyledButton>
        {onCancel && (
          <StyledButton type="button" onClick={onCancel} disabled={isSaving}>
            Cancel
          </StyledButton>
        )}
      </ActionRow>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </ViewForm>
  );
};

const ViewsManager = ({ objects }: { objects: Objects }) => {
  const [editingViewId, setEditingViewId] = useState<string | null>(null);
  const objectsWithViews = objects.filter((object) => object.views.length > 0);

  return (
    <>
      <h1>Views</h1>
      {objectsWithViews.length > 0 ? (
        <ViewGroups>
          {objectsWithViews.map((object) => (
            <section key={object.id}>
              <h2>{object.name}</h2>
              <ViewGrid>
                {object.views.map((view) =>
                  editingViewId === view.id ? (
                    <ViewBox key={view.id} $objectColor={object.color}>
                      <ViewEditor
                        objects={objects}
                        view={view}
                        onCancel={() => setEditingViewId(null)}
                        onSaved={() => setEditingViewId(null)}
                      />
                    </ViewBox>
                  ) : (
                    <ViewCard
                      key={view.id}
                      object={object}
                      view={view}
                      onEdit={() => setEditingViewId(view.id)}
                    />
                  ),
                )}
              </ViewGrid>
            </section>
          ))}
        </ViewGroups>
      ) : (
        <p>No views yet.</p>
      )}

      <ObjectBox
        style={{ boxSizing: "border-box", width: "100%", marginTop: "48px" }}
      >
        {objects.length === 0 ? (
          <>
            <h2>Create a view</h2>
            <p>Create an object before adding views.</p>
          </>
        ) : (
          <ViewEditor objects={objects} />
        )}
      </ObjectBox>
    </>
  );
};

export { ViewsManager };
