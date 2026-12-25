// The example document. It shows what is possible, and how to write it.
export const example = `= How to write here

Write as you always do. A few signs turn into layout: put *two stars* around bold words and _two underscores_ around italic ones. An empty line starts a new paragraph.

== Lists

- A minus makes a list
- like this one

+ A plus makes a numbered list
+ and counts by itself

== Formulas

Formulas stand between dollar signs, such as $a^2 + b^2 = c^2$ in the middle of a sentence. With a space after the first dollar sign, they get a line of their own:

$ x = (-b plus.minus sqrt(b^2 - 4 a c)) / (2 a) $

$ integral_0^oo e^(-x^2) dif x = sqrt(pi) / 2 $

Words inside a formula need quotes:

$ "profit" = "price" dot "quantity" - "costs" $

== Tables

#table(
  columns: 3,
  [Year], [Revenue], [Growth],
  [2024], [1.200 €], [–],
  [2025], [1.450 €], [20,8%],
)

== Longer texts

A footnote#footnote[It lands at the bottom of the page.] is easy to add. Write \`#outline()\` below the title for a table of contents, and \`#pagebreak()\` to start a new page.

Pictures come in with the picture button, or by pasting them.
`;
