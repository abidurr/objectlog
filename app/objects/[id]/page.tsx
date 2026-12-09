import { Suspense } from "react";
import { getObject, getRecords } from "@/app/actions";
import {
  Container,
  Header,
  UserNavigation,
  LetterIcon,
  ObjectBox,
  IconAndTitle,
  StyledButton,
  FieldInfo,
  ObjectsGrid,
  EditObject,
  ObjectFields,
} from "@/components/";
import { RecordForm } from "@/components/RecordForm";
import Link from "next/link";
import styled from "styled-components";
import { theme } from "@/components/theme";
import { FiArrowLeft, FiBookmark, FiClock } from "react-icons/fi";
import { IoBrushOutline } from "react-icons/io5";
import { ColorPill } from "@/components/StyledBits";
import { getBackgroundForColor } from "@/components/theme";
import moment from "moment-timezone";
import { RecordsTable } from "@/app/records/[objectID]/RecordsTable";
import { redirect } from "next/navigation";

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <Header />
      </Suspense>
      <Suspense fallback={null}>
        <UserNavigation />
      </Suspense>
      <Container>
        {/* <h1>Object details</h1> */}
        <Suspense fallback={<p>Loading object...</p>}>
          {Promise.all([params, searchParams]).then(
            ([{ id }, { page }]) => (
              <ObjectDetails id={id} pageParam={page} />
            ),
          )}
        </Suspense>
      </Container>
    </>
  );
}

async function ObjectDetails({
  id,
  pageParam,
}: {
  id: string;
  pageParam?: string | string[];
}) {
  const pageValue = Array.isArray(pageParam) ? pageParam[0] : pageParam;
  const requestedPage = Number.parseInt(pageValue ?? "1", 10);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const object = await getObject(id);

  if (!object) {
    return (
      <>
        <Link style={{ textDecoration: "none" }} href="/objects">
          <StyledButton>
            <FiArrowLeft />
            Back to Objects
          </StyledButton>
        </Link>
        <p>Object not found</p>
      </>
    );
  }

  const recordPage = await getRecords(id, page);
  const lastPage = Math.max(recordPage.totalPages, 1);
  if (page > lastPage) {
    redirect(`/objects/${id}?page=${lastPage}`);
  }

  return (
    <>
      <Link style={{ textDecoration: "none" }} href="/objects">
        <StyledButton>
          <FiArrowLeft />
          Back to Objects
        </StyledButton>
      </Link>
      <ObjectsGrid>
        <ObjectBox style={{ height: "fit-content" }}>
          <IconAndTitle>
            <LetterIcon
              $color={object?.color ?? undefined}
              $bgcolor={getBackgroundForColor(object?.color)}
            >
              {object?.name?.charAt(0).toUpperCase()}
            </LetterIcon>
            <h3>{object?.name}</h3>
          </IconAndTitle>
          <FieldsList>
            <FieldInfo>
              <FiBookmark />
              <FieldLabelSpan>id</FieldLabelSpan>
              <FieldLabelSpan>{object?.id}</FieldLabelSpan>
            </FieldInfo>
            <FieldInfo>
              <IoBrushOutline />
              <FieldLabelSpan>color</FieldLabelSpan>
              <ColorPill
                $textclr={object.color ?? "black"}
                $bgclr={getBackgroundForColor(object?.color)}
              >
                {object?.color ?? "Not available"}
              </ColorPill>
            </FieldInfo>
            <FieldInfo>
              <FiClock />
              <FieldLabelSpan>updated</FieldLabelSpan>
              {object?.updatedAt
                ? moment(object?.updatedAt).format("llll")
                : "Not available"}
            </FieldInfo>
            <FieldInfo>
              <FiClock />
              <FieldLabelSpan>created</FieldLabelSpan>

              {object?.createdAt
                ? moment(object?.createdAt).format("llll")
                : "Not available"}
            </FieldInfo>
          </FieldsList>
        </ObjectBox>
        <EditObject
          objectId={object.id}
          name={object.name}
          color={object.color}
        />
      </ObjectsGrid>
      <ObjectFields objectId={object.id} fields={object.fields} />
      <RecordsSection>
        <RecordsSectionHeader>
          <h2>Current records</h2>
          <Link
            href={`/records/${object.id}`}
            style={{ textDecoration: "none" }}
          >
            <StyledButton type="button">View records page</StyledButton>
          </Link>
        </RecordsSectionHeader>
        <RecordsTable
          objectId={object.id}
          fields={object.fields}
          records={recordPage.records}
        />
        <Pagination aria-label="Current record pages">
          {page > 1 ? (
            <Link href={`/objects/${object.id}?page=${page - 1}`}>
              Previous
            </Link>
          ) : (
            <span aria-disabled="true">Previous</span>
          )}
          <p>
            Page {page} of {Math.max(recordPage.totalPages, 1)} (
            {recordPage.total} records)
          </p>
          {page < recordPage.totalPages ? (
            <Link href={`/objects/${object.id}?page=${page + 1}`}>Next</Link>
          ) : (
            <span aria-disabled="true">Next</span>
          )}
        </Pagination>
      </RecordsSection>
      <RecordForm
        objectId={object.id}
        fields={object.fields}
        key={object.fields
          .map((field) => `${field.id}:${field.fieldType}`)
          .join("|")}
      />
      {/* <h1>{object?.name}</h1>
      <dl>
        <dt>ID</dt>
        <dd>{id}</dd>
        <dt>Name</dt>
        <dt>ID: {object?.id}</dt>
        <p>Name: {object?.name}</p>
        <p>color: {object?.color}</p>
        <dd>{object?.name ?? "Not found"}</dd>
        <dt>updatedAt</dt>
        <dd>{object?.updatedAt?.toLocaleDateString() ?? "Not available"}</dd>
        <dt>createdAt</dt>
        <dd>{object?.createdAt?.toLocaleDateString() ?? "Not available"}</dd>
        <dt>color</dt>
        <dd>{object?.color ?? "Not available"}</dd>
      </dl> */}
    </>
  );
}

const FieldLabelSpan = styled.span`
  display: inline-block;
  /* color: ${theme.PRIMARY_800}; */
  opacity: 0.4;
  font-family: monospace;
  font-size: 16px;
  margin-right: 8px;
  min-width: 80px;
`;

const FieldsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  p {
    margin: 0;
    padding: 0;
  }
`;

const RecordsSection = styled.section`
  margin: 24px 0;

  h2 {
    margin: 0;
  }
`;

const RecordsSectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;

  @media (max-width: ${theme.MOBILE_WIDTH}) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

const Pagination = styled.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 12px 0 24px;
  padding: 12px;
  border: 1px solid ${theme.PRIMARY_500};
  border-radius: 8px;
  background: ${theme.PRIMARY_800};
  color: ${theme.BLACK_TEXT_COLOR};

  a {
    color: ${theme.DARK_COLOR_TEXT};
    font-weight: 650;
  }

  [aria-disabled="true"] {
    opacity: 0.45;
  }

  p {
    margin: 0;
    text-align: center;
  }
`;
