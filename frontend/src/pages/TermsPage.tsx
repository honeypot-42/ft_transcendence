import { LegalPage, LegalSection } from '../components/layout/LegalPage';

export function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="1 January 2027">
      <LegalSection title="1. About SENTINEL">
        <p>
          SENTINEL is an educational project made by five students of 42 Madrid. By creating an
          account, you accept these terms.
        </p>
        <p>
          We offer the service as it is, without any warranty. It may contain errors, change or stop
          at any time. Do not use it as your only protection against attacks.
        </p>
      </LegalSection>

      <LegalSection title="2. Acceptable use">
        <p>SENTINEL shows data from real attacks. You must not:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Use the data or the API to attack other people or systems.</li>
          <li>Try the captured usernames and passwords on any other service.</li>
          <li>Publish captured passwords or other personal data.</li>
          <li>Try to break or overload the website or the API.</li>
          <li>Use the account of another person.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Public API">
        <ul className="list-disc space-y-1 pl-5">
          <li>Keep your API keys secret. You are responsible for how they are used.</li>
          <li>Each key has a request limit. Over the limit, the API answers with a 429 error.</li>
          <li>We can revoke a key if it is used against these terms.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Chat">
        <p>
          You are responsible for the messages you send. Do not send illegal content, threats,
          insults or spam.
        </p>
      </LegalSection>

      <LegalSection title="5. Account suspension">
        <p>
          We can suspend or delete an account that breaks these terms or puts the service or other
          users at risk.
        </p>
      </LegalSection>

      <LegalSection title="6. Applicable law">
        <p>These terms follow the law of Spain.</p>
      </LegalSection>
    </LegalPage>
  );
}
