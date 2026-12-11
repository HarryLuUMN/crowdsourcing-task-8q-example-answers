# Current task book snapshot

Source: https://docs.google.com/document/d/18CcF2D1bLW4AxdWLbvx-OyqJB1OsnZ_6Ude9FIwidew

This snapshot describes the six independent tasks represented by the active manifests. Each task starts in an empty editor; Idyll article prose and fixed study assets are provided.

## Vegalite

### Task 1 — Easy: Category Sales Bar Chart

Make a bar chart that lets readers compare total sales across Books, Games, and Music. Use the provided sales data (/sales-data.json), with one bar for each category. Give the chart and both axes clear titles.

Concept coverage: JSON structure, data loading, bar marks, field encodings, nominal and quantitative data, grouping, sum aggregation, chart and axis titles.

### Task 2 — Hard: Build a Linked Sales Explorer

Build two linked charts using /sales-data.json: a scatterplot showing sales by month and a bar chart showing total sales for each category. Show months as numbers and use different colors for the categories. Give the charts and axes clear titles.

Let readers set a minimum sales value with a slider from 0 to 250, starting at 120 and moving in steps of 10. Both charts should show only sales at or above that value. Readers should also be able to drag across the scatterplot to choose a range of months. Keep the other qualifying points visible but faded, and update the bars to show totals for the chosen months.

Changing the slider should keep the chosen months. Double-clicking should clear the month selection and restore totals for all qualifying months. Show each bar’s total when the reader points to it. If no sales match, remove the bars. Try these interactions before submitting.

Concept coverage: JSON structure, data loading, field encodings, calculated fields, multi-view composition, shared and view-specific transforms, variable parameters, slider bindings, interval selections, conditional highlighting, selection-based filtering, aggregation, transform order, empty-selection behavior, interaction state.

## Penrose

### Task 1 — Easy: Nested Sets

Create a diagram with three labeled sets: A, B, and C. A should sit entirely inside B, and B entirely inside C. Use the provided Domain and Style, then run your program to check that the diagram shows the intended nesting.

Concept coverage: typed declarations, object identifiers, predicate applications, directional containment, labels, Substance/Domain/Style separation.

### Task 2 — Hard: Model a Region Diagram

Create a diagram with four labeled sets: U, A, B, and C. Put A, B, and C inside U. A should partly overlap B, and B should partly overlap C, without either set enclosing the other. A and C should stay separate. Use the provided Domain and Style.

Add four labeled points, all inside U. Put p_0 in A only, p_1 in both A and B, p_2 in both B and C, and p_3 in C only. For each point, state whether it is inside or outside each of A, B, and C, as well as inside U.

Write the program from scratch. Use indexed statements, including at least one where condition, for the repeated relationships. Check that all the relationships hold in the finished diagram. The exact positions and circle sizes are up to you.

Concept coverage: typed declarations, Set and Point objects, predicate argument types and order, containment, partial overlap, disjointness, positive and negative membership, indexed statements, inclusive ranges, where conditions, constraint consistency, labels, geometric verification.

## Idyll

### Task 1 — Easy: Quantity and Price Calculator

Turn the supplied article into a simple shopping calculator. Let readers choose a quantity from 0 to 10 and a price from $1 to $20 using two sliders. Both sliders should move in steps of 1; start the quantity at 0 and the price at $5.

Place the sliders under “Choose Your Quantity” and “Set the Unit Price.” Under “Review Your Total,” show the chosen quantity, price, and total cost. All three should update as the reader moves either slider. The article text is provided; write the calculator code yourself.

Concept coverage: component syntax, literals and variable references, mutable variables, two-way bindings, sliders, reactive calculations, Display outputs, input bounds and defaults.

### Task 2 — Hard: Build a Scroll-Driven Sales Story

Turn the supplied article into a scrolling story about sales using sales-data.json. As readers scroll through its three sections, keep a line chart and two controls visible on the right. The chart should show sales over time, using different colors for the categories. Build the layout with the platform’s Scroller, Step, and Pinned components.

Let readers choose Books, Games, or Music, starting with Books. Add a sales-threshold slider from 0 to 500, starting at 150 and moving in steps of 10.

In “Overview,” show all categories. In “Focus,” show only the chosen category. In “Threshold,” keep that category’s full line visible and highlight the months whose sales are above the threshold. Show the current section’s name throughout. In Threshold only, also show how many months are highlighted and their combined sales. When none are above the threshold, show 0 for both and display “No sales exceed the threshold.” once.

Readers should be able to change either control at any point and scroll backward without losing their choices. The view should always match the current section. Use the supplied article text, but write all layout and interaction code yourself.

Concept coverage: component syntax, mutable variables, bindings, data loading, Scroller/Step/Pinned layout, scroll state, Select and Range controls, chart encodings, conditional expressions, array filtering, contextual highlighting, reactive dependency chains, counting and summation, empty-safe reduction, conditional rendering, comparison boundaries, state preservation.

### Article for Task 1 — Copy into the editor

```text
# A Simple Shopping Calculator

Use this calculator to explore how quantity and unit price affect the total cost of an order.

## Choose Your Quantity

Choose how many items you would like to buy, from 0 to 10.

## Set the Unit Price

Choose a price from $1 to $20 per item. The starting price is $5.

## Review Your Total

The selected quantity, unit price, and total cost are shown below. Adjust either control to see the order update.
```

### Article for Task 2 — Supplied prose

```text
Copy the prose below into an empty editor, then write all required Idyll components, declarations, bindings, and calculations yourself.
# Looking at Sales in Three Ways

Scroll through the sections to explore the same sales data from different perspectives.

## 1. Overview

Begin with monthly sales across all three product categories. This view provides the context for the comparisons that follow.

## 2. Focus

Choose one category to inspect its monthly sales. Comparing its observations helps reveal how sales vary over time.

## 3. Threshold

Which observations exceed your chosen threshold? Highlight those observations while keeping the category's other records visible. The highlighted count and total summarize those observations.
```
