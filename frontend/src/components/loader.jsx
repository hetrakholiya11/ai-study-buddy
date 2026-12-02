export default function Loader({ label = 'Loading…' }) {
  return <p className="loader" role="status"><span aria-hidden="true" />{label}</p>;
}
