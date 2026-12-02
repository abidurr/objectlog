import { Suspense } from "react";
import styled from "styled-components";
import { Header, UserNavigation } from "@/components";
import { Login } from "@/components/Login";
import { RecordForm } from "@/components/RecordForm";
import { RecentRecordsTable } from "./RecentRecordsTable";
import { getObjectsWithRecentRecords } from "@/app/actions";
import { auth0 } from "@/lib/auth0";
import { theme } from "@/components/theme";

const FieldsContainer = styled.main`
  box-sizing: border-box;
  width: 100%;
  max-width: 1600px;
  margin: 80px auto;
  padding: 0 clamp(16px, 4vw, 48px);

  @media (max-width: ${theme.MOBILE_WIDTH}) {
    margin: 24px auto;
  }
`;

const ObjectSection = styled.section`
  padding: 24px 0;
  border-top: 1px solid #ccc;

  h2 {
    margin: 0 0 16px;
  }
`;

const ObjectDetails = styled.details`
  margin-top: 12px;
  border: 1px solid ${theme.PRIMARY_400};
  border-radius: 8px;
  background: ${theme.PRIMARY_800};
  color: ${theme.BLACK_TEXT_COLOR};

  summary {
    padding: 14px 16px;
    cursor: pointer;
    font-weight: 700;
  }

  summary::marker {
    color: ${theme.DARK_COLOR_TEXT};
  }

  &[open] > summary {
    border-bottom: 1px solid ${theme.PRIMARY_400};
  }
`;

const DetailsContent = styled.div`
  box-sizing: border-box;
  width: 100%;
  padding: 16px;
`;

const FieldList = styled.ul`
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 12px;
    border: 1px solid ${theme.PRIMARY_400};
    border-radius: 6px;
    background: ${theme.PRIMARY_700};
  }

  p {
    margin: 6px 0 0;
  }
`;

async function FieldsContent() {
  const session = await auth0.getSession();
  if (!session?.user?.email) {
    return <Login />;
  }

  const objects = await getObjectsWithRecentRecords();

  return (
    <>
      <UserNavigation session={session} />
      <h1>Fields</h1>
      {objects.length === 0 ? (
        <p>You do not have any objects yet.</p>
      ) : (
        objects.map((object) => {
          const visibleFields = object.fields.filter((field) => field.visible);

          return (
            <ObjectSection key={object.id}>
              <h2>{object.name}</h2>
              <ObjectDetails>
                <summary>Show field properties</summary>
                <DetailsContent>
                  {object.fields.length === 0 ? (
                    <p>No fields yet.</p>
                  ) : (
                    <FieldList>
                      {object.fields.map((field) => (
                        <li key={field.id}>
                          <strong>{field.name}</strong> ({field.fieldType})
                          <p>
                            Options: {field.options.join(", ") || "—"} ·
                            {" "}Editable: {field.canEdit ? "Yes" : "No"} ·
                            {" "}Visible: {field.visible ? "Yes" : "No"}
                          </p>
                        </li>
                      ))}
                    </FieldList>
                  )}
                </DetailsContent>
              </ObjectDetails>
              <ObjectDetails>
                <summary>Recent records</summary>
                <DetailsContent>
                  {object.records.length === 0 ? (
                    <p>No records yet.</p>
                  ) : (
                    <RecentRecordsTable
                      fields={visibleFields}
                      records={object.records}
                    />
                  )}
                </DetailsContent>
              </ObjectDetails>
              <ObjectDetails>
                <summary>Add record for {object.name}</summary>
                <DetailsContent>
                  <RecordForm
                    objectId={object.id}
                    fields={object.fields}
                    key={`${object.id}:${object.fields
                      .map(
                        (field) =>
                          `${field.id}:${field.fieldType}:${field.visible}`,
                      )
                      .join("|")}`}
                  />
                </DetailsContent>
              </ObjectDetails>
            </ObjectSection>
          );
        })
      )}
    </>
  );
}

export default function Fields() {
  return (
    <>
      <Header />
      <FieldsContainer>
        <Suspense fallback={<p>Loading objects and records...</p>}>
          <FieldsContent />
        </Suspense>
      </FieldsContainer>
    </>
  );
}
