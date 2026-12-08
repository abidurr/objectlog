import { Suspense } from "react";
import { Header, Container, UserNavigation } from "@/components";
import GettingStartedGuide from "./GettingStartedGuide";

export default function Documentation() {
  return (
    <>
      <Header />
      <Suspense fallback={null}>
        <UserNavigation />
      </Suspense>
      <Container>
        {/* <h1>Documentation</h1> */}
        {/* <ol>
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
                A Calendar based on a date, datetime, or day-of-year field,
                displayed by day, week, month, or year, with records for the
                selected range. Day-of-year fields store a recurring month and
                day without a year, for dates such as birthdays.
              </li>
            </ul>
          </li>
        </ol> */}
        <GettingStartedGuide />
      </Container>
    </>
  );
}
