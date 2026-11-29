const drawings = {
  home: <path d="M3 10.5 12 3l9 7.5M5.5 9v11h4v-6h5v6h4V9" />,
  arrow: <path d="M4.5 12h14m-6-6 6 6-6 6" />,
  book: <path d="M12 6.5C9 4.5 6 4.5 3.5 5.5v13c2.5-1 5.5-1 8.5 1 3-2 6-2 8.5-1v-13C18 4.5 15 4.5 12 6.5Zm0 0v13" />
};

export function Icon({ name, className }: { name: keyof typeof drawings; className?: string }) {
  return (
    <svg className={className ? `icon ${className}` : 'icon'}
      width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {drawings[name]}
    </svg>
  );
}
