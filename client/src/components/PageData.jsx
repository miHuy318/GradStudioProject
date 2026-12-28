// One loading / error / retry state for a screen that loads several things at once.
//   <PageData requests={[a, b, c]}>{() => ...}</PageData>
// While any request is out: one "Đang tải…". When all have answered and some failed:
// one message and one "Thử lại" that asks again only for the ones that failed.
// When all are ready the children are shown (an empty list is the child's own message).
export default function PageData({ requests, children }) {
  const loading = requests.some((r) => r.status === 'loading');
  const failed = requests.filter((r) => r.status === 'error');

  if (loading) {
    return (
      <p role="status" className="note">
        Đang tải…
      </p>
    );
  }
  if (failed.length) {
    const retry = () => failed.forEach((r) => r.reload());
    return (
      <div role="alert" className="alert stack">
        <p>{failed[0].error && failed[0].error.message ? failed[0].error.message : 'Chưa tải được dữ liệu.'}</p>
        <p>
          <button type="button" className="btn" onClick={retry}>
            Thử lại
          </button>
        </p>
      </div>
    );
  }
  return children();
}
