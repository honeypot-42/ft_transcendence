import { LegalPage, LegalSection } from '../components/layout/LegalPage';

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="1 January 2027">
      <LegalSection title="1. Who we are">
        <p>
          SENTINEL is an educational project made by five students of 42 Madrid. We run decoy
          servers, called honeypots, to record attacks and study them. The team is responsible for
          the personal data described on this page.
        </p>
      </LegalSection>

      <LegalSection title="2. Data about our users">
        <p>When you create an account and use SENTINEL, we store:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your username, email and role.</li>
          <li>A protected version of your password. We never store the password itself.</li>
          <li>Your display name, bio and avatar, if you add them.</li>
          <li>Your contacts, messages and notifications, if you use those features.</li>
        </ul>
        <p>
          We use this data only to run your account and the features you use. The legal basis is
          providing the service you asked for.
        </p>
        <p>
          Other signed-in users can see your username, role, display name, bio, avatar and sign-up
          date. They can not see your email. Anyone who has the link to your avatar can open it.
        </p>
      </LegalSection>

      <LegalSection title="3. Data about attackers">
        <p>
          Our honeypots have no real users, so we treat every connection to them as a possible
          attack. For each one, we store:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>The IP address, and the approximate location we get from it.</li>
          <li>The usernames and passwords that were tried.</li>
          <li>The commands that were typed.</li>
          <li>The date, the protocol and the hash of any downloaded file.</li>
        </ul>
        <p>
          We use this data to detect, study and explain attacks. The legal basis is our legitimate
          interest in network security (GDPR, recital 49). Captured passwords may belong to real
          people, so we never publish them.
        </p>
      </LegalSection>

      <LegalSection title="4. Technical logs">
        <p>
          Our servers log the IP address, browser, date and address of each request. We use these
          logs to keep the service secure and to fix errors. The legal basis is our legitimate
          interest in security.
        </p>
      </LegalSection>

      <LegalSection title="5. How long we keep the data">
        <ul className="list-disc space-y-1 pl-5">
          <li>Account data: until your account is deleted.</li>
          <li>Attack data and technical logs: 90 days.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Who we share the data with">
        <p>
          We do not sell your data or show ads. If the VirusTotal check is enabled, we send the IP
          address of an attacker to VirusTotal to know its reputation. We never send data about our
          users.
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies">
        <p>We only use two cookies. Both are needed to keep you signed in:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <code className="font-mono text-primary">access_token</code>: proves who you are. It
            lasts 15 minutes.
          </li>
          <li>
            <code className="font-mono text-primary">refresh_token</code>: renews your session. It
            lasts 7 days.
          </li>
        </ul>
        <p>We do not use tracking or advertising cookies, so there is no cookie banner.</p>
      </LegalSection>
    </LegalPage>
  );
}
