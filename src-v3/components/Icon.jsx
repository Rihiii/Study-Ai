const ICON_PATHS = {
  home: [
    'M3 10.8 12 3l9 7.8',
    'M5.5 9.2V21h13V9.2',
    'M9.5 21v-7h5v7',
  ],
  book: [
    'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22.5z',
    'M4 5.5v17',
    'M8 7h8M8 11h8',
  ],
  brain: [
    'M12 4.2a3.3 3.3 0 0 0-5.8 2.1 3.1 3.1 0 0 0-1.1 5.9 3.2 3.2 0 0 0 3.1 5.3H12z',
    'M12 4.2a3.3 3.3 0 0 1 5.8 2.1 3.1 3.1 0 0 1 1.1 5.9 3.2 3.2 0 0 1-3.1 5.3H12z',
    'M12 4.2v15.6M8.5 8.2c1.5.1 2.1 1.1 2.1 2.4M15.5 8.2c-1.5.1-2.1 1.1-2.1 2.4',
  ],
  chart: [
    'M4 19.5h16',
    'M6.5 16V10M12 16V5M17.5 16v-3.5',
    'M5 7.5 10.5 4l5.2 3.1L20 3.8',
  ],
  sparkles: [
    'm12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z',
    'm19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
    'm5 2 .7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8L2.5 4.5l1.8-.7z',
  ],
  plus: [
    'M12 5v14M5 12h14',
  ],
  clock: [
    'M12 8v4l2.5 2.5',
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  ],
  close: [
    'm18 6-12 12M6 6l12 12',
  ],
  'arrow-up': [
    'M12 19V5M5 12l7-7 7 7',
  ],
  'arrow-up-right': [
    'M7 17 17 7M7 7h10v10',
  ],
  arrow: [
    'M5 12h14M13 6l6 6-6 6',
  ],
}

export default function Icon({ name, size = 22, strokeWidth = 1.8 }) {
  const paths = ICON_PATHS[name] || ICON_PATHS.sparkles
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((path) => <path key={path} d={path} />)}
    </svg>
  )
}
