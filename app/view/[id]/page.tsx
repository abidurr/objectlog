import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import styled from "styled-components";
import { getView } from "@/app/actions";
import type { ViewFieldItem } from "@/components/ViewRecordData";
import { ViewsContainer } from "@/components/ViewsContainer";
import { TableView } from "@/components/views/TableView";
import { auth0 } from "@/lib/auth0";
import { Header, Login, UserNavigation } from "@/components";
import { Container } from "@/components/Container";
import { CalendarView } from "@/components/views/CalendarView";
import { ChartView } from "@/components/views/ChartView";
import { KanbanView } from "@/components/views/KanbanView";
import { StyledButton } from "../../../components/StyledBits";
import { FiArrowLeft } from "react-icons/fi";

const ViewHeading = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: 24px;

  h1 {
    margin-bottom: 4px;
  }

  p {
    margin: 0;
  }
`;

function getConfigRecord(config: unknown): Record<string, unknown> {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return {};
  }
  return config as Record<string, unknown>;
}

function getConfiguredFieldIds(config: unknown) {
  const fieldIds = getConfigRecord(config).fieldIds;
  return Array.isArray(fieldIds)
    ? fieldIds.filter(
        (fieldId): fieldId is string => typeof fieldId === "string",
      )
    : [];
}

function getConfiguredColumnOrder(config: unknown) {
  const columnOrder = getConfigRecord(config).columnOrder;
  return Array.isArray(columnOrder)
    ? columnOrder.filter(
        (column): column is string => typeof column === "string",
      )
    : [];
}

function getConfiguredCardOrder(config: unknown) {
  const cardOrder = getConfigRecord(config).cardOrder;
  if (!cardOrder || typeof cardOrder !== "object" || Array.isArray(cardOrder)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(cardOrder).filter(
      (entry): entry is [string, string[]] =>
        Array.isArray(entry[1]) &&
        entry[1].every((recordId) => typeof recordId === "string"),
    ),
  );
}

function getViewField(
  fields: ViewFieldItem[],
  viewFieldId: string | null,
  config: unknown,
) {
  const configuredFieldId = getConfigRecord(config).fieldId;
  const fieldId =
    viewFieldId ??
    (typeof configuredFieldId === "string" ? configuredFieldId : "");
  return fields.find((field) => field.id === fieldId);
}

export default function ViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <Header />
      </Suspense>
      <Suspense
        fallback={
          <ViewsContainer>
            <p>Loading view...</p>
          </ViewsContainer>
        }
      >
        {params.then(({ id }) => (
          <ViewContent id={id} />
        ))}
      </Suspense>
    </>
  );
}

async function ViewContent({ id }: { id: string }) {
  const session = await auth0.getSession();
  if (!session) {
    return (
      <Container>
        <Login />
      </Container>
    );
  }

  const view = await getView(id);
  if (!view) {
    notFound();
  }

  const objectFields: ViewFieldItem[] = view.object.fields;
  const selectedFields = getConfiguredFieldIds(view.config)
    .map((fieldId) => objectFields.find((field) => field.id === fieldId))
    .filter((field): field is ViewFieldItem => Boolean(field));
  const viewField = getViewField(objectFields, view.fieldId, view.config);
  const records = view.object.records;
  const kanbanKey = JSON.stringify({
    fieldId: view.fieldId,
    columnOrder: getConfiguredColumnOrder(view.config),
    cardOrder: getConfiguredCardOrder(view.config),
    cardFieldIds: getConfiguredFieldIds(view.config),
    records: records.map((record) => [record.id, record.updatedAt]),
  });

  return (
    <>
      <UserNavigation session={session} />
      <ViewsContainer>
        <Link style={{ textDecoration: "none" }} href="/views">
          <StyledButton>
            <FiArrowLeft />
            Back to Views
          </StyledButton>
        </Link>
        <ViewHeading>
          <div>
            <h1>{view.name || "Untitled view"}</h1>
            <p>
              {view.object.name} | {view.viewType}
              {viewField ? ` | ${viewField.name}` : ""}
            </p>
          </div>
        </ViewHeading>

        {view.viewType === "TABLE" ? (
          <TableView fields={selectedFields} records={records} />
        ) : view.viewType === "KANBAN" ? (
          <>
            {records.length === 0 && <p>No records yet.</p>}
            {viewField?.fieldType === "SELECT" ? (
              <KanbanView
                key={kanbanKey}
                viewId={view.id}
                objectId={view.object.id}
                groupField={viewField}
                cardFields={selectedFields}
                records={records}
                columnOrder={getConfiguredColumnOrder(view.config)}
                cardOrder={getConfiguredCardOrder(view.config)}
              />
            ) : (
              <p role="alert">This Kanban view has no valid Select field.</p>
            )}
          </>
        ) : view.viewType === "CALENDAR" ? (
          viewField &&
          (viewField.fieldType === "DATE" ||
            viewField.fieldType === "DATETIME" ||
            viewField.fieldType === "DAYOFYEAR") ? (
            <CalendarView
              records={records}
              fields={objectFields}
              dateField={viewField}
            />
          ) : (
            <p role="alert">This calendar view has no valid date field.</p>
          )
        ) : viewField &&
          (viewField.fieldType === "ROUNDNUMBER" ||
            viewField.fieldType === "DECIMALNUMBER") ? (
          <ChartView
            records={records}
            fields={objectFields}
            numberField={viewField}
          />
        ) : (
          <p role="alert">
            This chart view has no valid round or decimal number field.
          </p>
        )}
      </ViewsContainer>
    </>
  );
}
