import { Suspense } from "react";
import { Header, Container, UserNavigation } from "@/components";

export default function Documentation() {
  return (
    <>
      <Header />
      <Suspense fallback={null}>
        <UserNavigation />
      </Suspense>
      <Container>
        <h1>Documentation</h1>
        <ol>
          <li>Make the Objects you need.</li>
          <li>Add Fields to the Object.</li>
          <li>Add Records for each Object.</li>
          <li>Add the Fields for each Record.</li>
          <li>
            Create a View for an Object to display its records as:
            <ul>
              <li>
                A Table with the fields you choose and their display order.
              </li>
              <li>
                A Kanban board grouped by a Select field, with draggable cards
                and columns.
              </li>
              <li>
                A bar Chart based on a round or decimal number field.
              </li>
              <li>
                A Calendar based on a date or datetime field, filtered by day,
                week, or month.
              </li>
            </ul>
          </li>
        </ol>
      </Container>
    </>
  );
}
