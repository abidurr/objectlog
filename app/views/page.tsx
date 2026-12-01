import { Suspense } from "react";
import { Header, Container, UserNavigation } from "@/components";
import { Login } from "@/components/Login";
import { getObjectsWithViews } from "@/app/actions";
import { ViewsManager } from "./ViewsManager";
import { auth0 } from "@/lib/auth0";

async function ViewsContent() {
  const session = await auth0.getSession();
  if (!session) {
    return <Login />;
  }

  const objects = await getObjectsWithViews();
  return (
    <>
      <UserNavigation session={session} />
      <ViewsManager objects={objects} />
    </>
  );
}

export default function Views() {
  return (
    <>
      <Header />
      <Container>
        <Suspense fallback={<p>Loading views...</p>}>
          <ViewsContent />
        </Suspense>
      </Container>
    </>
  );
}
