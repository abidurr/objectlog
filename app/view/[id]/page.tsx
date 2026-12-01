import { Suspense } from "react";
import Link from "next/link";
import styled from "styled-components";
import { notFound } from "next/navigation";
import { getView } from "@/app/actions";
import { Container, Header, Login, UserNavigation } from "@/components";
import { ObjectBox } from "@/components/StyledBits";
import { auth0 } from "@/lib/auth0";

const ViewRecord = styled(ObjectBox)`
  box-sizing: border-box;
  width: 100%;

  dl {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 8px 16px;
  }

  dt {
    font-weight: 650;
  }

  dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }

  pre {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`;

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
          <Container>
            <p>Loading view...</p>
          </Container>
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

  return (
    <>
      <UserNavigation session={session} />
      <Container>
        <Link href="/views">Back to views</Link>
        <h1>{view.name || "Untitled view"}</h1>
        <ViewRecord>
          <dl>
            <dt>Type</dt>
            <dd>{view.viewType}</dd>
            <dt>Object</dt>
            <dd>{view.object.name}</dd>
            <dt>Field</dt>
            <dd>{view.field?.name ?? "—"}</dd>
            <dt>Config</dt>
            <dd>
              <pre>{JSON.stringify(view.config, null, 2)}</pre>
            </dd>
          </dl>
        </ViewRecord>
      </Container>
    </>
  );
}
