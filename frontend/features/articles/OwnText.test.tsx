import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import OwnText from "./OwnText";

const marks = (text: string, lines: string[]) => {
  const { container } = render(
    <OwnText text={text} lines={lines.map((line) => ({ answer: 1, text: line }))} />,
  );
  expect(container.textContent).toBe(text);
  return [...container.querySelectorAll("mark")].map((mark) => mark.textContent);
};

test("marks only the writer's own sentences and never changes the text", () => {
  const text = "It is high [S1]. We waited two hours. Skip the market.";
  expect(marks(text, ["Skip the market.", "We waited two hours."])).toEqual([
    "We waited two hours.",
    "Skip the market.",
  ]);
  expect(marks(text, ["Reworded since."])).toEqual([]);
  expect(marks(text, [])).toEqual([]);
});

test("marks overlapping lines once", () => {
  expect(marks("We waited two hours.", ["We waited two hours.", "two hours."])).toEqual([
    "We waited two hours.",
  ]);
});
