"use client";

import { useMemo, useState } from "react";
import Calendar from "react-calendar";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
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
    color: #17231d;
  }

  .react-calendar__tile--hasActive {
    color: #17231d;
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

const PeriodCalendar = styled.div`
  display: grid;
  gap: 16px;
  min-height: 220px;
  align-content: start;
  padding: 16px;
  border: 1px solid #d5ddd7;
  border-radius: 10px;
  background: white;
  color: #17231d;
`;

const PeriodNavigation = styled.div`
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) 40px;
  gap: 8px;
  align-items: center;
  text-align: center;
`;

const PeriodNavigationButton = styled.button`
  min-height: 36px;
  border: 1px solid #d5ddd7;
  border-radius: 6px;
  background: white;
  color: inherit;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: #dce9df;
  }
`;

const DayDisplay = styled.div`
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 16px;
  border-radius: 8px;
  background: #f3f6f2;

  strong {
    color: #347346;
    font-size: 3rem;
    line-height: 1;
  }
`;

const WeekGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 480px) {
    gap: 4px;
  }
`;

const WeekDayButton = styled.button<{ $active: boolean }>`
  display: grid;
  justify-items: center;
  gap: 8px;
  min-width: 0;
  padding: 12px 4px;
  border: 1px solid ${({ $active }) => ($active ? "#347346" : "#d5ddd7")};
  border-radius: 6px;
  background: ${({ $active }) => ($active ? "#e8f1e9" : "white")};
  color: inherit;
  cursor: pointer;

  strong {
    font-size: 1.25rem;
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

function getWeekStart(date: Date) {
  const weekStart = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  return weekStart;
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
    return date.toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
    });
  }
  return fieldType === "DATE"
    ? date.toLocaleDateString()
    : date.toLocaleString();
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

  const weekStart = getWeekStart(selectedDate);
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
  const [selectedMonthInYear, setSelectedMonthInYear] = useState<number | null>(
    null,
  );
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const selectedYear = selectedDate.getFullYear();
  const selectedWeekStart = getWeekStart(selectedDate);
  const selectedWeekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(selectedWeekStart);
    date.setDate(date.getDate() + index);
    return date;
  });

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
    .filter(({ date }) =>
      range === "year" && selectedMonthInYear !== null
        ? date.getFullYear() === selectedYear &&
          date.getMonth() === selectedMonthInYear
        : isInSelectedRange(date, selectedDate, range),
    )
    .sort((first, second) => first.date.getTime() - second.date.getTime());
  const recordCountsByDate = new Map<string, number>();
  const recordCountsByMonth = new Map<string, number>();
  for (const { dateKey } of datedRecords) {
    const monthKey = dateKey.slice(0, 7);
    recordCountsByDate.set(dateKey, (recordCountsByDate.get(dateKey) ?? 0) + 1);
    recordCountsByMonth.set(
      monthKey,
      (recordCountsByMonth.get(monthKey) ?? 0) + 1,
    );
  }
  const selectedRecord =
    records.find((record) => record.id === selectedRecordId) ?? null;

  const changeRange = (nextRange: RangeMode) => {
    setRange(nextRange);
    setSelectedMonthInYear(null);
    setSelectedRecordId(null);
  };

  const selectDate = (date: Date) => {
    setSelectedDate(date);
    setSelectedRecordId(
      datedRecords.find((entry) => entry.dateKey === getDateKey(date))?.record
        .id ?? null,
    );
  };

  const moveSelectedDate = (amount: number) => {
    const nextDate = new Date(selectedDate);
    nextDate.setDate(nextDate.getDate() + amount * (range === "week" ? 7 : 1));
    setSelectedDate(nextDate);
    setSelectedRecordId(null);
  };

  const periodTitle =
    range === "day"
      ? selectedDate.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : `${selectedWeekStart.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })} to ${selectedWeekDates[6].toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`;
  const selectedDateRecordCount =
    recordCountsByDate.get(getDateKey(selectedDate)) ?? 0;
  const calendarView = range === "year" ? "year" : "month";
  const calendarActiveStartDate =
    calendarView === "year"
      ? new Date(selectedYear, 0, 1)
      : new Date(selectedYear, selectedDate.getMonth(), 1);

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
        {range === "day" || range === "week" ? (
          <PeriodCalendar>
            <PeriodNavigation>
              <PeriodNavigationButton
                type="button"
                aria-label={`Previous ${range}`}
                onClick={() => moveSelectedDate(-1)}
              >
                <FiChevronLeft aria-hidden="true" />
              </PeriodNavigationButton>
              <strong>{periodTitle}</strong>
              <PeriodNavigationButton
                type="button"
                aria-label={`Next ${range}`}
                onClick={() => moveSelectedDate(1)}
              >
                <FiChevronRight aria-hidden="true" />
              </PeriodNavigationButton>
            </PeriodNavigation>
            {range === "day" ? (
              <DayDisplay>
                <strong>{selectedDate.getDate()}</strong>
                <span>
                  {selectedDate.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
                <CalendarTileCount>
                  {selectedDateRecordCount}{" "}
                  {selectedDateRecordCount === 1 ? "record" : "records"}
                </CalendarTileCount>
              </DayDisplay>
            ) : (
              <WeekGrid>
                {selectedWeekDates.map((date) => {
                  const dateKey = getDateKey(date);
                  return (
                    <WeekDayButton
                      key={dateKey}
                      type="button"
                      $active={dateKey === getDateKey(selectedDate)}
                      aria-pressed={dateKey === getDateKey(selectedDate)}
                      aria-label={date.toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                      onClick={() => selectDate(date)}
                    >
                      <span>
                        {date.toLocaleDateString(undefined, {
                          weekday: "short",
                        })}
                      </span>
                      <strong>{date.getDate()}</strong>
                      <CalendarTileCount>
                        {recordCountsByDate.get(dateKey) ?? 0}
                      </CalendarTileCount>
                    </WeekDayButton>
                  );
                })}
              </WeekGrid>
            )}
          </PeriodCalendar>
        ) : (
          <CalendarPanel>
            <Calendar
              value={selectedDate}
              activeStartDate={calendarActiveStartDate}
              view={calendarView}
              maxDetail="month"
              minDetail={calendarView === "year" ? "year" : "month"}
              onActiveStartDateChange={({ action, activeStartDate }) => {
                if (action === "drillDown") {
                  return;
                }
                if (activeStartDate) {
                  setSelectedDate(activeStartDate);
                  setSelectedMonthInYear(null);
                  setSelectedRecordId(null);
                }
              }}
              onClickMonth={(date) => {
                setSelectedDate(date);
                setSelectedMonthInYear(date.getMonth());
                setSelectedRecordId(null);
              }}
              onClickDay={selectDate}
              tileContent={({ date, view }) => {
                const count =
                  view === "year"
                    ? recordCountsByMonth.get(getMonthKey(date))
                    : view === "month"
                      ? recordCountsByDate.get(getDateKey(date))
                      : 0;
                return count ? (
                  <CalendarTileCount>{count}</CalendarTileCount>
                ) : null;
              }}
            />
          </CalendarPanel>
        )}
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
                ? selectedMonthInYear === null
                  ? selectedDate.getFullYear()
                  : selectedDate.toLocaleDateString(undefined, {
                      month: "long",
                      year: "numeric",
                    })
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
