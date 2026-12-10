import Link from "next/link";
import { getTableOfContents } from "fumadocs-core/content/toc";
import styled from "styled-components";
import { theme } from "@/components/theme";

const guideSections = [
  {
    title: "1. Create an object",
    content: (
      <p>
        An object is the home for one category of information, such as books,
        projects, recipes, or household items. Give it a name that makes sense
        to you. You can create one from the{" "}
        <Link href="/objects">Objects page</Link>.
      </p>
    ),
  },
  {
    title: "2. Choose its fields",
    content: (
      <p>
        Fields are the details you want to save for every record in an object.
        Add only what is useful to you: text, a date or time, a number, or
        choices from a list. A field&apos;s type controls what kind of value it
        accepts; for example, Select lets you choose one option, while
        Multi-select lets you choose several. Review field settings on the{" "}
        <Link href="/fields">Fields page</Link>, or manage an object&apos;s
        fields from its page under <Link href="/objects">Objects</Link>.
      </p>
    ),
  },
  {
    title: "3. Add records",
    content: (
      <p>
        A record is one specific item in your object. In an object for books,
        each book gets its own record. Give each record a name, then fill in the
        values for the fields you created. Open an object from the{" "}
        <Link href="/records">Records page</Link> to add or update its records.
      </p>
    ),
  },
  {
    title: "4. Choose a view",
    content: (
      <>
        <p>
          Views change how you look at an object&apos;s records; they do not
          represent a new copy of the information. Choose the fields that matter
          for the task at hand:
        </p>
        <ul>
          <li>
            <strong>Table</strong> shows records in rows and lets you choose and
            order the fields to display.
          </li>
          <li>
            <strong>Kanban</strong> groups records into columns using a Select
            field. You can move cards between columns.
          </li>
          <li>
            <strong>Chart</strong> shows a bar chart based on a whole-number or
            decimal-number field.
          </li>
          <li>
            <strong>Calendar</strong> places records on a calendar using a date
            or date-and-time field. A day-of-year field is useful for repeating
            dates such as birthdays.
          </li>
        </ul>
        <p>
          Create and manage these layouts on the{" "}
          <Link href="/views">Views page</Link>. For example, keep your project
          details in one object, then use a table to review them and a Kanban
          view to follow their status.
        </p>
      </>
    ),
  },
  {
    title: "A simple way to get started",
    content: (
      <p>
        Start with one category you already track. Create its object, add a few
        fields you know you need, enter a couple of records, and then choose a
        view that makes those records easy to use. You can adjust the fields and
        views as your needs become clearer.
      </p>
    ),
  },
];

const tableOfContents = getTableOfContents(
  guideSections.map(({ title }) => `### ${title}`).join("\n"),
);

const GuideSection = styled.section`
  margin: 48px 0;
  padding-top: 24px;
  /* border-top: 1px solid ${theme.PRIMARY_400}; */

  h2 {
    margin-bottom: 12px;
  }

  h3 {
    margin: 28px 0 8px;
    scroll-margin-top: 24px;
  }

  p,
  li {
    line-height: 1.65;
  }

  a {
    color: ${theme.RAINBOW.BLUE};
  }

  nav ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    padding-left: 20px;
  }
`;

export default function GettingStartedGuide() {
  return (
    <GuideSection>
      <h1>Documentation</h1>
      <h2>How ObjectLog works</h2>
      <p>
        ObjectLog gives you a flexible way to keep track of things that matter
        to you. Instead of starting with a fixed form, you make an{" "}
        <strong>object</strong> for a kind of thing, choose the{" "}
        <strong>fields</strong> that describe it, and add a{" "}
        <strong>record</strong> for each individual item. For example, an object
        for books could have fields for author, reading status, and rating, with
        one record for each book.
      </p>
      <nav aria-label="Guide sections">
        <ul style={{ display: "flex", flexDirection: "column" }}>
          {tableOfContents.map((item) => (
            <li key={item.url}>
              <Link href={item.url}>{item.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
      {guideSections.map((section, index) => {
        const item = tableOfContents[index];

        return (
          <section key={item.url}>
            <h3 id={item.url.slice(1)}>{section.title}</h3>
            {section.content}
          </section>
        );
      })}
    </GuideSection>
  );
}
