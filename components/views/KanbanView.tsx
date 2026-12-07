"use client";

import { useState } from "react";
import {
  DragDropContext,
  Draggable,
  Droppable,
  type DropResult,
} from "@hello-pangea/dnd";
import { useRouter } from "next/navigation";
import styled from "styled-components";
import { updateKanbanConfig, updateRecord } from "@/app/actions";
import {
  formatViewRecordValue,
  getViewRecordFieldValue,
} from "@/components/ViewRecordData";
import { theme } from "@/components/theme";
import type {
  ViewFieldItem,
  ViewRecordItem,
} from "@/components/ViewRecordData";

type KanbanColumn = {
  option: string | null;
  records: ViewRecordItem[];
};

const BoardScroller = styled.div`
  overflow-x: auto;
  padding-bottom: 12px;
`;

const BoardColumns = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 16px;
  min-height: 320px;
  width: max-content;
  min-width: 100%;
`;

const BoardColumn = styled.section<{ $isDragging: boolean }>`
  box-sizing: border-box;
  flex: 0 0 300px;
  min-height: 280px;
  padding: 12px;
  border: 1px solid ${theme.PRIMARY_400};
  border-radius: 10px;
  background: ${({ $isDragging }) =>
    $isDragging ? theme.PRIMARY_300 : theme.PRIMARY_200};
  color: ${theme.BLACK_TEXT_COLOR};
`;

const ColumnHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 8px;
  border-radius: 6px;
  background: ${theme.PRIMARY_500};
  cursor: grab;
  touch-action: none;
  color: ${theme.BLACK_TEXT_COLOR};

  &:focus-visible {
    outline: 3px solid ${theme.DARK_COLOR_TEXT};
    outline-offset: 2px;
  }

  h3 {
    margin: 0;
  }
`;

const Cards = styled.div`
  display: grid;
  align-content: start;
  gap: 10px;
  min-height: 220px;
  border-radius: 6px;
`;

const BoardCard = styled.article<{ $isDragging: boolean }>`
  padding: 12px;
  border: 1px solid ${theme.PRIMARY_400};
  border-radius: 8px;
  background: ${({ $isDragging }) =>
    $isDragging ? theme.PRIMARY_700 : theme.PRIMARY_800};
  box-shadow: 0 1px 3px rgb(0 0 0 / 10%);
  cursor: grab;
  touch-action: none;
  color: ${theme.BLACK_TEXT_COLOR};

  &:focus-visible {
    outline: 3px solid ${theme.DARK_COLOR_TEXT};
    outline-offset: 2px;
  }

  h4 {
    margin: 0 0 8px;
    overflow-wrap: anywhere;
  }

  p {
    margin: 4px 0 0;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
`;

function getColumnId(option: string | null) {
  return `column:${option === null ? "__unassigned__" : `option:${option}`}`;
}

function buildColumns(
  records: ViewRecordItem[],
  groupField: ViewFieldItem,
  columnOrder: string[],
  cardOrder: Record<string, string[]>,
): KanbanColumn[] {
  const options = [...new Set(groupField.options)];
  const configuredOrder = columnOrder.filter(
    (option) => option === "" || options.includes(option),
  );
  const orderedOptions = [
    ...configuredOrder,
    ...options.filter((option) => !configuredOrder.includes(option)),
    ...(configuredOrder.includes("") ? [] : [""]),
  ];
  const recordsByOption = new Map<string | null, ViewRecordItem[]>();

  for (const record of records) {
    const value = getViewRecordFieldValue(record, groupField);
    const option =
      typeof value === "string" && options.includes(value) ? value : null;
    recordsByOption.set(option, [
      ...(recordsByOption.get(option) ?? []),
      record,
    ]);
  }

  return orderedOptions.map((option) => {
    const key = option || "";
    const groupedRecords = recordsByOption.get(option || null) ?? [];
    const savedOrder = cardOrder[key] ?? [];
    const savedIndexes = new Map(
      savedOrder.map((recordId, index) => [recordId, index]),
    );
    return {
      option: option || null,
      records: [...groupedRecords].sort((first, second) => {
        const firstIndex = savedIndexes.get(first.id);
        const secondIndex = savedIndexes.get(second.id);
        if (firstIndex === undefined) {
          return secondIndex === undefined ? 0 : 1;
        }
        return secondIndex === undefined ? -1 : firstIndex - secondIndex;
      }),
    };
  });
}

function serializeCardOrder(columns: KanbanColumn[]) {
  return Object.fromEntries(
    columns.map((column) => [
      column.option ?? "",
      column.records.map((record) => record.id),
    ]),
  );
}

export function KanbanView({
  viewId,
  objectId,
  groupField,
  cardFields,
  records,
  columnOrder,
  cardOrder,
}: {
  viewId: string;
  objectId: string;
  groupField: ViewFieldItem;
  cardFields: ViewFieldItem[];
  records: ViewRecordItem[];
  columnOrder: string[];
  cardOrder: Record<string, string[]>;
}) {
  const router = useRouter();
  const [columns, setColumns] = useState(() =>
    buildColumns(records, groupField, columnOrder, cardOrder),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination || isSaving) {
      return;
    }

    const previousColumns = columns;
    const nextColumns = columns.map((column) => ({
      ...column,
      records: [...column.records],
    }));

    if (result.type === "COLUMN") {
      const [movedColumn] = nextColumns.splice(result.source.index, 1);
      if (!movedColumn) {
        return;
      }
      nextColumns.splice(result.destination.index, 0, movedColumn);
    } else {
      const sourceColumn = nextColumns.find(
        (column) => getColumnId(column.option) === result.source.droppableId,
      );
      const destinationColumn = nextColumns.find(
        (column) =>
          getColumnId(column.option) === result.destination?.droppableId,
      );
      if (!sourceColumn || !destinationColumn) {
        return;
      }
      const [movedRecord] = sourceColumn.records.splice(result.source.index, 1);
      if (!movedRecord) {
        return;
      }
      destinationColumn.records.splice(
        result.destination.index,
        0,
        movedRecord,
      );
    }

    setColumns(nextColumns);
    setError("");
    setIsSaving(true);
    try {
      if (result.type !== "COLUMN") {
        const sourceColumn = previousColumns.find(
          (column) => getColumnId(column.option) === result.source.droppableId,
        );
        const destinationColumn = nextColumns.find(
          (column) =>
            getColumnId(column.option) === result.destination?.droppableId,
        );
        const movedRecord = sourceColumn?.records[result.source.index];
        if (
          movedRecord &&
          sourceColumn?.option !== destinationColumn?.option &&
          destinationColumn
        ) {
          await updateRecord({
            objectId,
            recordId: movedRecord.id,
            values: { [groupField.id]: destinationColumn.option ?? "" },
          });
        }
      }

      await updateKanbanConfig({
        viewId,
        columnOrder: nextColumns.map((column) => column.option ?? ""),
        cardOrder: serializeCardOrder(nextColumns),
      });
      router.refresh();
    } catch (caughtError) {
      console.error("Could not save Kanban arrangement:", caughtError);
      setColumns(previousColumns);
      setError(
        process.env.NODE_ENV === "development" && caughtError instanceof Error
          ? caughtError.message
          : "Could not save the Kanban arrangement. Please try again.",
      );
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <BoardScroller>
        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="columns" direction="horizontal" type="COLUMN">
            {(provided) => (
              <BoardColumns
                ref={provided.innerRef}
                {...provided.droppableProps}
              >
                {columns.map((column, index) => (
                  <Draggable
                    key={getColumnId(column.option)}
                    draggableId={getColumnId(column.option)}
                    index={index}
                    isDragDisabled={isSaving}
                  >
                    {(columnProvided, columnSnapshot) => (
                      <BoardColumn
                        ref={columnProvided.innerRef}
                        {...columnProvided.draggableProps}
                        $isDragging={columnSnapshot.isDragging}
                        style={columnProvided.draggableProps.style}
                      >
                        <ColumnHeader {...columnProvided.dragHandleProps}>
                          <h3>{column.option ?? "Unassigned"}</h3>
                          <span>{column.records.length}</span>
                        </ColumnHeader>
                        <Droppable
                          droppableId={getColumnId(column.option)}
                          type="CARD"
                        >
                          {(cardsProvided, cardsSnapshot) => (
                            <Cards
                              ref={cardsProvided.innerRef}
                              {...cardsProvided.droppableProps}
                              style={{
                                background: cardsSnapshot.isDraggingOver
                                  ? theme.PRIMARY_300
                                  : undefined,
                              }}
                            >
                              {column.records.map((record, recordIndex) => (
                                <Draggable
                                  key={record.id}
                                  draggableId={record.id}
                                  index={recordIndex}
                                  isDragDisabled={isSaving}
                                >
                                  {(recordProvided, recordSnapshot) => (
                                    <BoardCard
                                      ref={recordProvided.innerRef}
                                      {...recordProvided.draggableProps}
                                      {...recordProvided.dragHandleProps}
                                      $isDragging={recordSnapshot.isDragging}
                                      style={
                                        recordProvided.draggableProps.style
                                      }
                                    >
                                      <h4>{record.name}</h4>
                                      {cardFields.map((field) => (
                                        <p key={field.id}>
                                          <strong>{field.name}:</strong>{" "}
                                          {formatViewRecordValue(
                                            getViewRecordFieldValue(
                                              record,
                                              field,
                                            ),
                                          )}
                                        </p>
                                      ))}
                                    </BoardCard>
                                  )}
                                </Draggable>
                              ))}
                              {cardsProvided.placeholder}
                            </Cards>
                          )}
                        </Droppable>
                      </BoardColumn>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </BoardColumns>
            )}
          </Droppable>
        </DragDropContext>
      </BoardScroller>

      {isSaving && <p role="status">Saving board arrangement...</p>}
    </>
  );
}
