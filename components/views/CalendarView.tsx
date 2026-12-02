"use client";

import { useMemo, useState } from "react";
import Calendar from "react-calendar";
import styled from "styled-components";
import {
  formatViewRecordValue,
  getViewRecordFieldValue,
  ViewRecordDetails,
} from "@/components/ViewRecordData";
import type {
  ViewFieldItem,
  ViewRecordItem,
} from "@/components/ViewRecordData";

type RangeMode = "day" | "week" | "month" | "year";

const CalendarLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(320px, 1fr) minmax(300px, 420px);
  gap: 20px;
  align-items: start;

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const CalendarPanel = styled.div`
  min-width: 0;
  padding: 16px;
  border: 1px solid #d5ddd7;
  border-radius: 10px;
  background: white;
  color: #17231d;

  .react-calendar {
    width: 100%;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
  }

  .react-calendar__navigation button,
  .react-calendar__tile {
    border-radius: 6px;
    color: inherit;
  }

  .react-calendar__tile--active,
  .react-calendar__tile--active:enabled:hover,
  .react-calendar__tile--active:enabled:focus {
    background: #347346;
    color: white;
  }

  .react-calendar__tile--now {
    background: #e8f1e9;
  }

  .react-calendar__tile:enabled:hover,
  .react-calendar__tile:enabled:focus,
  .react-calendar__navigation button:enabled:hover,
  .react-calendar__navigation button:enabled:focus {
    background: #dce9df;
  }
`;

const RangeControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
`;

const RangeButton = styled.button<{ $active: boolean }>`
  padding: 8px 12px;
  border: 1px solid #347346;
  border-radius: 6px;
  background: ${({ $active }) => ($active ? "#347346" : "white")};
  color: ${({ $active }) => ($active ? "white" : "#17231d")};
  cursor: pointer;
`;

const CalendarTileCount = styled.small`
  display: block;
  min-height: 1em;
  color: #347346;
  font-weight: 700;
`;

const RecordList = styled.div`
  display: grid;
  gap: 8px;
  margin-top: 16px;
`;

const RecordButton = styled.button<{ $active: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid ${({ $active }) => ($active ? "#347346" : "#d5ddd7")};
  border-radius: 6px;
  background: ${({ $active }) => ($active ? "#e8f1e9" : "white")};
  color: #17231d;
  text-align: left;
  cursor: pointer;

  span {
    overflow-wrap: anywhere;
  }
`;

const DetailsPanel = styled.aside`
  min-width: 0;
`;

function getDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function getMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function parseRecordDate(
  value: unknown,
  fieldType: ViewFieldItem["fieldType"],
  year: number,
) {
  if (typeof value !== "string" || !value) {
    return null;
  }

  if (fieldType === "DAYOFYEAR") {
    if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) {
      return null;
    }
    const date = new Date(
      year,
      Number(value.slice(0, 2)) - 1,
      Number(value.slice(3, 5)),
    );
    return getDateKey(date).slice(5) === value ? date : null;
  }

  if (fieldType === "DATE") {
    const dateParts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (dateParts) {
      const date = new Date(
        Number(dateParts[1]),
        Number(dateParts[2]) - 1,
        Number(dateParts[3]),
      );
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getRecordDateLabel(date: Date, fieldType: ViewFieldItem["fieldType"]) {
  if (fieldType === "DAYOFYEAR") {
    return date.toLocaleDateString(undefined, { month: "long", day: "numeric" });
  }
  return fieldType === "DATE" ? date.toLocaleDateString() : date.toLocaleString();
}

function isInSelectedRange(date: Date, selectedDate: Date, range: RangeMode) {
  if (range === "day") {
    return getDateKey(date) === getDateKey(selectedDate);
  }
  if (range === "month") {
    return (
      date.getFullYear() === selectedDate.getFullYear() &&
      date.getMonth() === selectedDate.getMonth()
    );
  }
  if (range === "year") {
    return date.getFullYear() === selectedDate.getFullYear();
  }

  const weekStart = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    selectedDate.getDate(),
  );
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const dateKey = getDateKey(date);
  return dateKey >= getDateKey(weekStart) && dateKey <= getDateKey(weekEnd);
}

export function CalendarView({
  records,
  fields,
  dateField,
}: {
  records: ViewRecordItem[];
  fields: ViewFieldItem[];
  dateField: ViewFieldItem;
}) {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [range, setRange] = useState<RangeMode>("month");
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const selectedYear = selectedDate.getFullYear();

  const datedRecords = useMemo(
    () =>
      records.flatMap((record) => {
        const date = parseRecordDate(
          getViewRecordFieldValue(record, dateField),
          dateField.fieldType,
          selectedYear,
        );
        return date ? [{ record, date, dateKey: getDateKey(date) }] : [];
      }),
    [dateField, records, selectedYear],
  );
  const matchingRecords = datedRecords
    .filter(({ date }) => isInSelectedRange(date, selectedDate, range))
    .sort((first, second) => first.date.getTime() - second.date.getTime());
  const recordCountsByDate = new Map<string, number>();
  const recordCountsByMonth = new Map<string, number>();
  for (const { dateKey } of datedRecords) {
    const monthKey = dateKey.slice(0, 7);
    recordCountsByDate.set(
      dateKey,
      (recordCountsByDate.get(dateKey) ?? 0) + 1,
    );
    recordCountsByMonth.set(
      monthKey,
      (recordCountsByMonth.get(monthKey) ?? 0) + 1,
    );
  }
  const selectedRecord =
    records.find((record) => record.id === selectedRecordId) ?? null;

  const changeRange = (nextRange: RangeMode) => {
    setRange(nextRange);
    setSelectedRecordId(null);
  };

  return (
    <CalendarLayout>
      <section>
        <h2>{dateField.name}</h2>
        <RangeControls aria-label="Calendar display range">
          {(["day", "week", "month", "year"] as const).map((rangeOption) => (
            <RangeButton
              key={rangeOption}
              type="button"
              $active={range === rangeOption}
              aria-pressed={range === rangeOption}
              onClick={() => changeRange(rangeOption)}
            >
              {rangeOption[0].toUpperCase() + rangeOption.slice(1)}
            </RangeButton>
          ))}
        </RangeControls>
        <CalendarPanel>
          <Calendar
            value={selectedDate}
            view={range === "year" ? "year" : "month"}
            maxDetail="year"
            minDetail="month"
            onActiveStartDateChange={({ activeStartDate }) => {
              if (range === "year" && activeStartDate) {
                setSelectedDate(activeStartDate);
              }
            }}
            onClickMonth={(date) => {
              setSelectedDate(date);
              changeRange("month");
            }}
            onClickDay={(date) => {
              setSelectedDate(date);
              const dateKey = getDateKey(date);
              setSelectedRecordId(
                datedRecords.find((entry) => entry.dateKey === dateKey)?.record
                  .id ?? null,
              );
            }}
            tileContent={({ date, view }) => {
              const count =
                view === "year"
                  ? recordCountsByMonth.get(getMonthKey(date))
                  : view === "month"
                    ? recordCountsByDate.get(getDateKey(date))
                    : 0;
              return count ? <CalendarTileCount>{count}</CalendarTileCount> : null;
            }}
          />
        </CalendarPanel>
        <h3>
          Records for{" "}
          {range === "day"
            ? selectedDate.toLocaleDateString()
            : range === "month"
              ? selectedDate.toLocaleDateString(undefined, {
                  month: "long",
                  year: "numeric",
                })
              : range === "year"
                ? selectedDate.getFullYear()
                : "the selected week"}
        </h3>
        {matchingRecords.length === 0 ? (
          <p>No records in this range.</p>
        ) : (
          <RecordList>
            {matchingRecords.map(({ record, date }) => (
              <RecordButton
                key={record.id}
                type="button"
                $active={selectedRecordId === record.id}
                onClick={() => setSelectedRecordId(record.id)}
              >
                <span>{record.name}</span>
                <span>
                  {dateField.fieldType === "DAYOFYEAR"
                    ? getRecordDateLabel(date, dateField.fieldType)
                    : formatViewRecordValue(
                        getViewRecordFieldValue(record, dateField),
                      ) || getRecordDateLabel(date, dateField.fieldType)}
                </span>
              </RecordButton>
            ))}
          </RecordList>
        )}
      </section>
      <DetailsPanel aria-live="polite">
        {selectedRecord ? (
          <ViewRecordDetails record={selectedRecord} fields={fields} />
        ) : (
          <p>Select a record to view its data.</p>
        )}
      </DetailsPanel>
    </CalendarLayout>
  );
}
