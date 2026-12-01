"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import type { Chart as ChartInstance } from "chart.js";
import {
  getViewRecordFieldValue,
  ViewRecordDetails,
} from "@/components/ViewRecordData";
import type {
  ViewFieldItem,
  ViewRecordItem,
} from "@/components/ViewRecordData";

const ChartLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
  gap: 20px;
  align-items: start;

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const ChartPanel = styled.div`
  box-sizing: border-box;
  min-width: 0;
  height: 480px;
  padding: 16px;
  border: 1px solid #d5ddd7;
  border-radius: 10px;
  background: white;
`;

const DetailsPanel = styled.aside`
  min-width: 0;
`;

export function ChartView({
  records,
  fields,
  numberField,
}: {
  records: ViewRecordItem[];
  fields: ViewFieldItem[];
  numberField: ViewFieldItem;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [chartError, setChartError] = useState("");

  const chartRecords = useMemo(
    () =>
      records.flatMap((record) => {
        const rawValue = getViewRecordFieldValue(record, numberField);
        if (rawValue === null || rawValue === undefined || rawValue === "") {
          return [];
        }
        const value = Number(rawValue);
        return Number.isFinite(value) ? [{ record, value }] : [];
      }),
    [numberField, records],
  );
  const selectedRecord =
    records.find((record) => record.id === selectedRecordId) ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || chartRecords.length === 0) {
      return;
    }

    let cancelled = false;
    let chart: ChartInstance | null = null;
    setChartError("");

    void import("chart.js/auto")
      .then(({ default: Chart }) => {
        if (cancelled) {
          return;
        }
        chart = new Chart(canvas, {
          type: "bar",
          data: {
            labels: chartRecords.map(({ record }) => record.name),
            datasets: [
              {
                label: numberField.name,
                data: chartRecords.map(({ value }) => value),
                backgroundColor: "rgba(71, 133, 87, 0.72)",
                borderColor: "rgb(44, 99, 60)",
                borderWidth: 1,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            onClick: (_event, elements) => {
              const recordIndex = elements[0]?.index;
              if (recordIndex !== undefined) {
                setSelectedRecordId(chartRecords[recordIndex]?.record.id ?? null);
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                title: { display: true, text: numberField.name },
              },
              x: {
                ticks: { maxRotation: 55, minRotation: 0 },
              },
            },
          },
        });
      })
      .catch((error: unknown) => {
        console.error("Could not load the chart:", error);
        setChartError("Could not load the chart.");
      });

    return () => {
      cancelled = true;
      chart?.destroy();
    };
  }, [chartRecords, numberField.name]);

  return (
    <ChartLayout>
      <section>
        <h2>{numberField.name}</h2>
        {chartError ? (
          <p role="alert">{chartError}</p>
        ) : chartRecords.length === 0 ? (
          <p>No records contain a numeric value for this field.</p>
        ) : (
          <ChartPanel>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`Bar chart of ${numberField.name} by record`}
            />
          </ChartPanel>
        )}
      </section>
      <DetailsPanel aria-live="polite">
        {selectedRecord ? (
          <ViewRecordDetails record={selectedRecord} fields={fields} />
        ) : (
          <p>Click a bar to view that record.</p>
        )}
      </DetailsPanel>
    </ChartLayout>
  );
}
