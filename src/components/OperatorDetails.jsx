import { OPERATOR } from '../config';

/** The operator's details from config.js, as one address block; empty fields are skipped. */
export default function OperatorDetails() {
  const rows = [
    ['Upravljavec', OPERATOR.name],
    ['Naslov', OPERATOR.address],
    ['Davčna številka', OPERATOR.taxNumber],
  ].filter(([, value]) => value);
  return (
    <p>
      {rows.map(([label, value]) => (
        <span key={label} className="block"><strong>{label}:</strong> {value}</span>
      ))}
      {OPERATOR.email && (
        <span className="block">
          <strong>E-pošta:</strong>{' '}
          <a href={`mailto:${OPERATOR.email}`} className="text-rp-accent hover:underline">{OPERATOR.email}</a>
        </span>
      )}
    </p>
  );
}
