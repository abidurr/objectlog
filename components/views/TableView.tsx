import styled from "styled-components";
import {
  ObjectTable,
  ObjectTableContainer,
} from "@/components/StyledBits";
import {
  formatViewRecordValue,
  getViewRecordFieldValue,
} from "@/components/ViewRecordData";
import type {
  ViewFieldItem,
  ViewRecordItem,
} from "@/components/ViewRecordData";

const FullWidthTable = styled(ObjectTableContainer)`
  width: 100%;
  max-width: 100%;
`;

export function TableView({
  fields,
  records,
}: {
  fields: ViewFieldItem[];
  records: ViewRecordItem[];
}) {
  return (
    <FullWidthTable>
      <ObjectTable>
        <thead>
          <tr>
            <th scope="col">Record</th>
            {fields.map((field) => (
              <th
                key={field.id}
                scope="col"
                className={
                  field.fieldType === "ROUNDNUMBER" ||
                  field.fieldType === "DECIMALNUMBER"
                    ? "numeric-column"
                    : undefined
                }
              >
                {field.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.length === 0 ? (
            <tr>
              <td colSpan={fields.length + 1}>No records yet.</td>
            </tr>
          ) : (
            records.map((record) => (
              <tr key={record.id}>
                <th scope="row" className="record-name-cell">
                  {record.name}
                </th>
                {fields.map((field) => (
                  <td
                    key={field.id}
                    className={
                      field.fieldType === "LONGTEXT"
                        ? "longtext-column"
                        : field.fieldType === "ROUNDNUMBER" ||
                            field.fieldType === "DECIMALNUMBER"
                          ? "numeric-column"
                          : undefined
                    }
                  >
                    {formatViewRecordValue(
                      getViewRecordFieldValue(record, field),
                    )}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </ObjectTable>
    </FullWidthTable>
  );
}
