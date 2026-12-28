// The three states every screen that loads data must show.
//   <DataState request={list} empty="Chưa có booking nào.">{(data) => ...}</DataState>
// loading: a short message; error: the message plus a Retry button that loads again
// without reloading the page; empty: a message, never a blank area.
export default function DataState({ request, empty, isEmpty, children }) {
  const { status, data, error, reload } = request;

  if (status === 'idle') return null;
  if (status === 'loading') {
    return (
      <p role="status" className="note">
        Đang tải…
      </p>
    );
  }
  if (status === 'error') {
    return (
      <div role="alert" className="alert stack">
        <p>{error && error.message ? error.message : 'Chưa tải được dữ liệu.'}</p>
        <p>
          <button type="button" className="btn" onClick={reload}>
            Thử lại
          </button>
        </p>
      </div>
    );
  }
  const isEmptyData = isEmpty ? isEmpty(data) : Array.isArray(data) && data.length === 0;
  if (isEmptyData) return <p className="note">{empty}</p>;
  return children(data);
}
