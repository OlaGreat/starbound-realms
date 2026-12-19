import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStellar } from './hooks/useStellar';
import { useLeaderboard } from './hooks/useLeaderboard';
import { useRecentlyActivePlayers } from './hooks/useRecentlyActivePlayers';
import { SettingsPanel } from './components/SettingsPanel';
import { GameView } from './components/GameView';
import { BattleShareView, readSharedBattleId } from './components/BattleShareView';
import { Leaderboard } from './components/Leaderboard';
import { RecentlyActivePlayers } from './components/RecentlyActivePlayers';
import { NotificationProvider, useNotification } from './components/Notifications';
import { OnboardingModal, ONBOARDING_STEPS } from './components/OnboardingModal';
import { truncateAddress } from './lib/format';
import { getConfiguredNetworkLabel } from './lib/starboundClient';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000';
const NETWORK_LABEL = getConfiguredNetworkLabel();
const ONBOARDING_STEPS_WITH_TRADE = [
  ...ONBOARDING_STEPS.slice(0, 4),
  {
    title: 'Trade resources',
    body: 'Open the Trade tab to offer one resource for another. Escrowed offers settle on-chain once a taker accepts.',
  },
  ...ONBOARDING_STEPS.slice(4),
];

// ── Styles ────────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: 'radial-gradient(ellipse at 50% 0%, rgba(99,179,237,0.08) 0%, #080b14 60%)',
    display: 'flex',
    flexDirection: 'column',
  },

  nav: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1.25rem 2.5rem',
    borderBottom: '1px solid var(--border)',
    backdropFilter: 'blur(10px)',
    position: 'sticky',
    top: 0,
    zIndex: 10,
    background: 'rgba(8,11,20,0.8)',
  },

  navLogo: {
    fontSize: '1.2rem',
    fontWeight: 700,
    color: 'var(--accent)',
    letterSpacing: '0.05em',
  },

  navLinks: {
    display: 'flex',
    alignItems: 'center',
    gap: '2rem',
    listStyle: 'none',
  },

  navLink: {
    color: 'var(--text-muted)',
    background: 'transparent',
    border: 'none',
    textDecoration: 'none',
    fontSize: '0.9rem',
    transition: 'color 0.2s',
    cursor: 'pointer',
  },

  hero: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    padding: '6rem 2rem 4rem',
    gap: '1.5rem',
  },

  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    background: 'rgba(99,179,237,0.1)',
    border: '1px solid var(--border)',
    borderRadius: '999px',
    padding: '0.3rem 0.9rem',
    fontSize: '0.8rem',
    color: 'var(--accent)',
    letterSpacing: '0.05em',
  },

  title: {
    fontSize: 'clamp(2.8rem, 7vw, 5rem)',
    fontWeight: 800,
    lineHeight: 1.1,
    background: 'linear-gradient(135deg, #e2e8f0 0%, #63b3ed 50%, #9f7aea 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
  },

  subtitle: {
    fontSize: 'clamp(1rem, 2.5vw, 1.25rem)',
    color: 'var(--text-muted)',
    maxWidth: '580px',
    lineHeight: 1.7,
  },

  ctaGroup: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: '0.5rem',
  },

  btnPrimary: {
    background: 'var(--accent)',
    color: '#080b14',
    border: 'none',
    borderRadius: '8px',
    padding: '0.8rem 2rem',
    fontSize: '0.95rem',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'opacity 0.2s, box-shadow 0.2s',
    boxShadow: '0 0 20px var(--accent-glow)',
  },

  btnSecondary: {
    background: 'transparent',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '0.8rem 2rem',
    fontSize: '0.95rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'border-color 0.2s',
  },

  features: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '1.25rem',
    maxWidth: '900px',
    width: '100%',
    margin: '3rem auto 0',
    padding: '0 2rem',
  },

  featureCard: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    padding: '1.5rem',
    textAlign: 'left',
  },

  featureIcon: {
    fontSize: '1.8rem',
    marginBottom: '0.75rem',
  },

  featureTitle: {
    fontSize: '0.95rem',
    fontWeight: 700,
    marginBottom: '0.4rem',
    color: 'var(--text)',
  },

  featureDesc: {
    fontSize: '0.85rem',
    color: 'var(--text-muted)',
    lineHeight: 1.6,
  },

  gameLoop: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
    justifyContent: 'center',
    margin: '3rem 2rem 0',
    padding: '1.25rem 2rem',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    maxWidth: '800px',
    width: 'calc(100% - 4rem)',
  },

  gameLoopStep: {
    fontSize: '0.85rem',
    color: 'var(--text-muted)',
    fontWeight: 500,
  },

  gameLoopArrow: {
    color: 'var(--accent)',
    fontSize: '1rem',
  },

  footer: {
    textAlign: 'center',
    padding: '2rem',
    color: 'var(--text-muted)',
    fontSize: '0.8rem',
    borderTop: '1px solid var(--border)',
    marginTop: '4rem',
  },

  footerLink: {
    color: 'var(--accent)',
    textDecoration: 'none',
  },

  walletConnected: {
    background: 'rgba(104, 211, 145, 0.1)',
    border: '1px solid rgba(104, 211, 145, 0.3)',
    color: 'var(--green)',
    borderRadius: '8px',
    padding: '0.8rem 2rem',
    fontSize: '0.95rem',
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  copyBtn: {
    padding: '0.45rem 0.8rem',
    borderRadius: '6px',
    border: '1px solid var(--border)',
    background: 'var(--bg-card)',
    color: 'var(--text-muted)',
    fontSize: '0.8rem',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },

  leaderboardSection: {
    maxWidth: '900px',
    width: '100%',
    margin: '3rem auto 0',
    padding: '0 2rem',
  },

  leaderboardTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    marginBottom: '1rem',
    color: 'var(--text)',
  },

  sectionError: {
    color: 'var(--text-muted)',
    fontSize: '0.9rem',
    margin: '0.5rem 0',
  },

  retryButton: {
    background: 'transparent',
    color: 'var(--accent)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '0.4rem 0.9rem',
    fontSize: '0.85rem',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function App() {
  // A shared battle link opens that battle on its own page, with no wallet.
  const sharedBattleId = readSharedBattleId(window.location.search);
  if (sharedBattleId !== null) {
    return <BattleShareView backendUrl={BACKEND_URL} battleId={sharedBattleId} />;
  }

  return (
    <NotificationProvider>
      <AppContent />
    </NotificationProvider>
  );
}

function AppContent() {
  const { t } = useTranslation();
  const { walletAddress, isConnected: walletConnected, error: walletError, connectWallet, signTransaction } =
    useStellar();
  useNotification(walletError);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <div style={styles.page}>
      {/* First-time-visitor guide (#138) — shows once, tracked in localStorage */}
      <OnboardingModal steps={ONBOARDING_STEPS_WITH_TRADE} />

      {/* Nav */}
      <nav style={styles.nav}>
        <span style={styles.navLogo}>{t('nav.brand')}</span>
        <ul style={styles.navLinks}>
          <li>
            <SettingsPanel network={NETWORK_LABEL} />
          </li>
          <li>
            <button
              type="button"
              style={styles.navLink}
              onClick={() => setShowLeaderboard((open) => !open)}
              aria-expanded={showLeaderboard}
            >
              {t('nav.leaderboard')}
            </button>
          </li>
          <li>
            <a
              href="https://github.com/OlaGreat/starbound-realms"
              target="_blank"
              rel="noreferrer"
              style={styles.navLink}
            >
              {t('nav.github')}
            </a>
          </li>
          <li>
            <a
              href="https://github.com/OlaGreat/starbound-realms/blob/main/docs/architecture.md"
              target="_blank"
              rel="noreferrer"
              style={styles.navLink}
            >
              {t('nav.docs')}
            </a>
          </li>
        </ul>
      </nav>

      {/* Hero */}
      <section style={styles.hero}>
        <span style={styles.badge}>{t('hero.badge')}</span>

        <h1 style={styles.title}>
          Conquer the Galaxy.
          <br />
          Own Everything.
        </h1>

        <p style={styles.subtitle}>
          {t('hero.subtitle')}
        </p>

        <div style={styles.ctaGroup}>
          {walletConnected && walletAddress ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                style={styles.walletConnected}
                aria-label={t('hero.connectedAria', { address: walletAddress })}
              >
                {t('hero.connected', { address: truncateAddress(walletAddress) })}
              </button>
              {/* #125: Copy-to-clipboard button for wallet address */}
              <button
                type="button"
                style={styles.copyBtn}
                onClick={() => {
                  navigator.clipboard.writeText(walletAddress);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                aria-label={t('hero.copyAria')}
              >
                {copied ? t('hero.copied') : t('hero.copy')}
              </button>
            </div>
          ) : (
            <button style={styles.btnPrimary} onClick={connectWallet}>
              {t('hero.connect')}
            </button>
          )}
          <a
            href="https://github.com/OlaGreat/starbound-realms"
            target="_blank"
            rel="noreferrer"
          >
            <button style={styles.btnSecondary}>{t('hero.viewGithub')}</button>
          </a>
        </div>

        {/* Game loop */}
        <div style={styles.gameLoop}>
          {(t('hero.gameLoop', { returnObjects: true }) as string[]).map(
            (step, i, arr) => (
              <React.Fragment key={step}>
                <span style={styles.gameLoopStep}>{step}</span>
                {i < arr.length - 1 && <span style={styles.gameLoopArrow} aria-hidden="true">→</span>}
              </React.Fragment>
            )
          )}
        </div>
      </section>

      {/* Recently active players (#311) — shows a new visitor the galaxy is alive */}
      <RecentlyActivePlayersSection />

      {/* Leaderboard — fetched only while open, to stay under the route's rate limit */}
      {showLeaderboard && <LeaderboardSection />}

      {/* Game view — only rendered once a wallet is connected */}
      {walletConnected && walletAddress && (
        <GameView
          walletAddress={walletAddress}
          signTransaction={signTransaction}
          backendUrl={BACKEND_URL}
        />
      )}

      {/* Features */}
      <div style={styles.features}>
        {[
          { icon: '🌌', title: t('features.galaxy.title'), desc: t('features.galaxy.desc') },
          { icon: '⚔️', title: t('features.combat.title'), desc: t('features.combat.desc') },
          { icon: '⛏️', title: t('features.mine.title'), desc: t('features.mine.desc') },
          { icon: '🔐', title: t('features.trustless.title'), desc: t('features.trustless.desc') },
        ].map((f) => (
          <div key={f.title} style={styles.featureCard}>
            <div style={styles.featureIcon} aria-hidden="true">{f.icon}</div>
            <div style={styles.featureTitle}>{f.title}</div>
            <div style={styles.featureDesc}>{f.desc}</div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <footer style={styles.footer}>
        <p>
          {t('footer.openSource')}
          <a
            href="https://github.com/OlaGreat/starbound-realms"
            style={styles.footerLink}
            target="_blank"
            rel="noreferrer"
          >
            {t('footer.contribute')}
          </a>{' '}
          {t('footer.builtOn')}
          <a
            href="https://stellar.org"
            style={styles.footerLink}
            target="_blank"
            rel="noreferrer"
          >
            {t('footer.stellar')}
          </a>
        </p>
      </footer>
    </div>
  );
}

// ── Leaderboard ───────────────────────────────────────────────────────────────

/**
 * Fetches the leaderboard and renders it. Kept as a separate component so the
 * rate-limited `GET /leaderboard` call only fires while the section is open.
 */
function LeaderboardSection() {
  const [retryKey, setRetryKey] = useState(0);
  return <LeaderboardSectionContent key={retryKey} onRetry={() => setRetryKey((key) => key + 1)} />;
}

function LeaderboardSectionContent({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const { players, alliancePlayers, isLoading, error } = useLeaderboard(BACKEND_URL);

  return (
    <section style={styles.leaderboardSection}>
      <h2 style={styles.leaderboardTitle}>{t('sections.leaderboard')}</h2>
      {error ? (
        <div>
          <p style={styles.sectionError}>{error}</p>
          <button type="button" style={styles.retryButton} onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : (
        <Leaderboard
          players={players}
          alliancePlayers={alliancePlayers}
          isLoading={isLoading}
          error={error}
        />
      )}
    </section>
  );
}

// ── Recently active players ───────────────────────────────────────────────────

function RecentlyActivePlayersSection() {
  const [retryKey, setRetryKey] = useState(0);
  return <RecentlyActivePlayersSectionContent key={retryKey} onRetry={() => setRetryKey((key) => key + 1)} />;
}

function RecentlyActivePlayersSectionContent({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const { players, isLoading, error } = useRecentlyActivePlayers(BACKEND_URL);

  return (
    <section style={styles.leaderboardSection} aria-labelledby="recently-active-title">
      <h2 id="recently-active-title" style={styles.leaderboardTitle}>
        {t('sections.recentlyActive')}
      </h2>
      {error ? (
        <div>
          <p style={styles.sectionError}>{error}</p>
          <button type="button" style={styles.retryButton} onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : (
        <RecentlyActivePlayers players={players} isLoading={isLoading} error={error} />
      )}
    </section>
  );
}
