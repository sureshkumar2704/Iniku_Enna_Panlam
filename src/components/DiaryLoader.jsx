export default function DiaryLoader({ label = 'Getting your day ready…' }) {
  return (
    <div className="diary-loader" role="status" aria-live="polite">
      <svg className="diary-loader__book" viewBox="0 0 64 52" aria-hidden="true">
        <path className="diary-loader__page" d="M6 11c10-3 18-1 26 5v29c-8-6-16-8-26-5V11Z" />
        <path className="diary-loader__page diary-loader__page--right" d="M58 11c-10-3-18-1-26 5v29c8-6 16-8 26-5V11Z" />
        <path className="diary-loader__spine" d="M32 16v29" />
        <path className="diary-loader__lines" d="M13 20c5-1 9 0 13 2M13 27c5-1 9 0 13 2m12-7c4-2 8-3 13-2m-13 9c4-2 8-3 13-2" />
        <path className="diary-loader__spark" d="m49 4 1.5 4L55 9.5 50.5 11 49 15l-1.5-4-4.5-1.5 4.5-1.5L49 4Z" />
      </svg>
      <span>{label}</span>
      <i className="diary-loader__dots" aria-hidden="true">•••</i>
    </div>
  );
}
