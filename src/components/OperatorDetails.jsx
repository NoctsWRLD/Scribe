import { OPERATOR } from '../config';

/** The operator's details from config.js; empty fields are skipped. */
export default function OperatorDetails() {
  const rows = [
    ['Upravljavec', OPERATOR.name],
    ['Naslov', OPERATOR.address],
    ['Davčna številka', OPERATOR.taxNumber],
  ].filter(([, value]) => value);
  return (
    <>
      {rows.map(([label, value]) => <p key={label}><strong>{label}:</strong> {value}</p>)}
      {OPERATOR.email && (
        <p>
          <strong>E-pošta:</strong>{' '}
          <a href={`mailto:${OPERATOR.email}`} className="text-rp-accent hover:underline">{OPERATOR.email}</a>
        </p>
      )}
    </>
  );
}
