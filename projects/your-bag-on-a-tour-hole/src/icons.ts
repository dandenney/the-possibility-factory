const paths: Record<string, string> = {
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  close: "m6 6 12 12M6 18 18 6",
  share: "M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2",
  bag: "M6 9h11l-2 13H8L6 9Zm1 4h9M9 9V4H5q-2-3 1-3h3v3m4 5V6h5q3-3 0-3h-5v3m4 5q6 2 0 9",
  replay: "M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
  layers: "m2 8 10-5 10 5-10 5L2 8Zm0 4 10 5 10-5M2 16l10 5 10-5",
  chart: "M4 20v-6m7 6V4m7 16V9",
  pin: "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  arrow: "M3 12h18m-7-7 7 7-7 7",
};
export function icon(key: string) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
}
