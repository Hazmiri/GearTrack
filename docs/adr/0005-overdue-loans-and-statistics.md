# ADR-0005: Count overdue loans once

- Review date: 18 December 2026
- Scope: GT-105 and GT-107 · Local dates and department totals
- Status: For review in the integrated build

## Context

A return date is a day, not an instant. At 00:30 on 2 July in Manchester the UTC date is still 1 July. Using that UTC date could permit yesterday’s checkout date and keep a late item out of the warning. Reading figures from visible cards would also change utilisation whenever staff filtered the list.

## Decision

Build a fixed-width local key from year, month and day. Validate stored dates and flag only active loans strictly earlier than today. getDashboard() joins items by ID and passes the same view to getStats(). The pill and warning cards use the same overdue flags. Divide loaned equipment by all equipment, round once and return zero for an empty inventory.

## Alternative

A saved overdue flag becomes stale at midnight. A repeating interval would do unnecessary work. Schedule the next local midnight and refresh when the tab becomes visible. Explicit local components avoid relying on the output pattern of a formatting locale.

## Consequences

Text accompanies the red tint. Malformed dates display “Check date” and stay out of the count. The denominator never depends on search. This assumes one active loan per item and a correctly configured device clock. A multi-site deployment needs an agreed business time zone and an authoritative clock.

## Evidence

An on-time tripod raised utilisation from 25% to 50% while the Sony remained the only overdue loan. Returning Sony dropped the warning to zero. In a separate test an open dashboard crossed UK midnight and changed the pill without a reload.

js/dataService.js · localDay(), isOverdue(), getStats() · checks 07–09, 13, 17–18 · [Current results](../tests/results/dashboard-checks.md)

## Reference

[MDN, Date and local time](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date) (accessed 18 December 2026).
