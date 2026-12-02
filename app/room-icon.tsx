const paths = {
  board: "M4 4h16v16H4zM4 10h16m-10 0v10",
  box: "M4 8.5 12 4l8 4.5v7L12 20l-8-4.5zM4 8.5l8 4.5 8-4.5M12 13v7",
  return: "M10 5 5 10l5 5M5 10h9a5 5 0 0 1 0 10h-3",
  report: "M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6m-6 4h6",
  right: "m9 6 6 6-6 6",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  up: "m6 18 12-12M8 6h10v10",
  plus: "M12 5v14M5 12h14",
  menu: "M4 6h16M4 12h16M4 18h16",
  search: "M14.5 10a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM13.5 13.5 19 19",
  calendar: "M4 6h16v14H4zM8 4v4m8-4v4M4 11h16",
  case: "M3 7h18v13H3zM9 7V4h6v3M3 12h18m-13-1v3m8-3v3",
  camera: "M3 7.5h4.5l1.5-2h6l1.5 2H21v12H3zM15 13.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  lens: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  card: "M7 3.5h7L18 8v12.5H6V5zM9 6v4m3-4v4m3-2v2",
  tripod: "M7 5h10v4H7zm5 4v11m0-9-6 9m6-9 6 9",
  drone: "M9 10h6v4H9zm0 0L6 6m9 4 3-4m-9 8-3 4m9-4 3 4M3 6h5m8 0h5M3 18h5m8 0h5",
  tool: "m14 7 3 3 3-3a5 5 0 0 1-6.8 6.3L7 19.5 4.5 17l6.2-6.2A5 5 0 0 1 17 4z",
  people: "M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 19v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1m1-13a3 3 0 0 1 0 6m1 2a4 4 0 0 1 4 4v1",
  settings: "M4 7h16M4 17h16M8 4v6m8 4v6",
  signOut: "M10 5H5v14h5m4-11 4 4-4 4m-5-4h10",
  lock: "M7 11h10v9H7zm2 0V7a3 3 0 0 1 6 0v4m-3 3v2",
  eye: "M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6ZM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  eyeOff: "m3 3 18 18M10 6.25A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a15 15 0 0 1-2.5 3.1M6.2 7.9A16 16 0 0 0 2.5 12s3.5 6 9.5 6a10 10 0 0 0 4-.8",
  check: "m5 12 4 4L19 6",
} as const;

export function RoomIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="room-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
