import { useRef, useState } from 'react';
import { Box, Button, Card, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { navConfig } from '../layouts/navConfig';
import { useRole } from '../RoleContext';
import { usePort } from '../demo/PortStore';
import { dayKey, formatDuration } from '../demo/format';
import { inboxWaiting } from '../demo/inbox';
import { tr, useT } from '../i18n/LanguageContext';

// Bangladesh time, like every other time on screen.
function greeting() {
  const hour = (new Date().getUTCHours() + 6) % 24;
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// The welcome banner: who is signed in, today's date and the three counts that need attention.
function Welcome() {
  const { state } = usePort();
  const { canOpen, role } = useRole();
  const t = useT();
  const expected = state.visits.filter((v) => v.stage === 'Expected').length;
  const decisions = state.corrections.filter((c) => !c.decision).length + state.truckChanges.filter((c) => !c.done).length;
  // Brand green is never a background behind text (M2 Annex 24.5), so the banner is neutral with green accents.
  const circle = (size, position) => ({ position: 'absolute', ...position, width: size, height: size, borderRadius: '50%', bgcolor: (th) => alpha(th.palette.primary.main, 0.06), pointerEvents: 'none' });
  return (
    <Card
      component="section"
      aria-label={t('Welcome')}
      sx={{
        position: 'relative', overflow: 'hidden', p: { xs: 3, sm: 5 }, mb: 5, boxShadow: 'none', bgcolor: 'background.neutral',
        borderLeft: (th) => `6px solid ${th.palette.primary.main}`,
      }}
    >
      <Box sx={circle(280, { right: -60, top: -60 })} />
      <Box sx={circle(200, { right: 120, bottom: -100 })} />
      <Typography variant="overline" color="text.secondary">Benapole (BEN) · {dayKey()}</Typography>
      <Typography variant="h3" component="h1" sx={{ mt: 1, mb: 1 }}>{t(greeting())}, {role.person}</Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 560 }}>
        {plural(expected, 'truck')} expected at the border gate, {plural(state.manifests.length, 'consignment')} on record and {plural(decisions, 'request')} waiting for a decision.
      </Typography>
      <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" sx={{ mt: 3 }}>
        {canOpen('/inbox') && (
          <Button component={RouterLink} to="/inbox" variant="contained">
            {t('Review inbox')} ({decisions})
          </Button>
        )}
        {canOpen('/dashboard') && (
          <Button component={RouterLink} to="/dashboard" variant="outlined" color="inherit">
            {t('Open dashboard')}
          </Button>
        )}
      </Stack>
    </Card>
  );
}

// Each tile says in one or two live lines what waits there, from the port record (M2 Annex 24.3). A line is red
// only when something is blocked and amber when it needs attention; otherwise it stays neutral.
function useTileLines() {
  const p = usePort();
  const { state } = p;
  const count = (n, one, many) => `${n} ${tr(n === 1 ? one : many)}`;
  const oldest = (times) => {
    const first = times.filter(Boolean).sort()[0];
    return first ? `${tr('oldest')} ${formatDuration(first)}` : null;
  };
  const line = (text, tone) => ({ text, tone });
  const atGate = state.visits.filter((v) => v.stage === 'Expected');
  const toWeigh = state.visits.filter((v) => (v.stage === 'Admitted' || v.stage === 'Manifest not yet available') && !v.weigh);
  const toPost = state.visits.filter((v) => v.stage === 'Weighed' && !v.posting && !v.holding);
  const holding = state.visits.filter((v) => v.holding && v.stage !== 'Exited');
  const atShed = state.visits.filter((v) => (v.posting && v.posting.accepted == null) || (v.stage === 'Posted' && !v.receipt?.locked));
  const loads = state.deliveryRequests.flatMap((d) => d.slots.filter((sl) => sl.enteredAt && !sl.load));
  const unpaid = state.bills.filter((b) => b.status === 'Payment due');
  const passes = state.passes.filter((x) => p.passStatus(x) === 'Waiting approval');
  const decisions = inboxWaiting(p);
  const holds = p.activeHolds.length;
  const keyed = state.boes.filter((b) => b.source === 'Keyed by the agency' || b.release?.source === "Keyed from Customs' reference").length;
  const waitLine = (list, one, many, key) => (list.length ? [line([count(list.length, one, many), oldest(list.map(key))].filter(Boolean).join(' · '))] : []);
  return {
    '/inbox': decisions ? [line(count(decisions, 'decision waiting', 'decisions waiting'), 'warning')] : [],
    '/manifests': [line(count(state.manifests.length, 'consignment on record', 'consignments on record'))],
    '/border-gate': [
      ...(state.bnswDown ? [line(tr('BNSW down: keyed lines'), 'error')] : []),
      ...waitLine(atGate, 'truck expected', 'trucks expected', (v) => v.expectedAt ?? v.enteredAt),
    ],
    '/weighbridge': waitLine(toWeigh, 'truck to weigh', 'trucks to weigh', (v) => v.gateIn?.at),
    '/posting': [
      ...waitLine(toPost, 'truck to post', 'trucks to post', (v) => v.weigh?.at),
      ...(holding.length ? [line(count(holding.length, 'in the holding area', 'in the holding area'))] : []),
    ],
    '/warehousing': [
      ...(atShed.length ? [line(count(atShed.length, 'truck at the shed', 'trucks at the shed'))] : []),
      ...(loads.length ? [line(count(loads.length, 'load to lock', 'loads to lock'))] : []),
    ],
    '/inland-gate': [
      ...(state.exitCheckDown ? [line(tr('Exit check down'), 'error')] : []),
      ...(passes.length ? [line(count(passes.length, 'Exit Pass waiting approval', 'Exit Passes waiting approval'))] : []),
    ],
    '/billing': unpaid.length ? [line(count(unpaid.length, 'bill with payment due', 'bills with payment due'), 'warning')] : [],
    '/customs': holds ? [line(count(holds, 'hold open', 'holds open'), 'error')] : [],
    '/external': [
      line(state.bnswDown ? tr('BNSW down') : tr('BNSW live'), state.bnswDown ? 'error' : undefined),
      ...(keyed && !state.bnswDown ? [line(count(keyed, 'keyed value to check', 'keyed values to check'), 'warning')] : []),
    ],
  };
}

const TONE_COLOR = { error: 'error.text', warning: 'warning.text' };

const twoLineTitle = { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', overflowWrap: 'anywhere', hyphens: 'auto' };

// Icon, name and up to two live lines (none on set-up screens, which have no queue). A name cut to two lines shows in full in a tooltip.
function Tile({ item, lines }) {
  const t = useT();
  const titleRef = useRef(null);
  const [clipped, setClipped] = useState(false);
  // Measured on hover and focus because whether a name clips depends on the tile's current width.
  const checkClipped = () => setClipped(titleRef.current.scrollHeight > titleRef.current.clientHeight);
  const lifted = { transform: 'translateY(-2px)', boxShadow: (th) => th.customShadows.dialog };
  return (
    <Tooltip title={clipped ? t(item.title) : ''} arrow disableInteractive describeChild>
      <Card
        component={RouterLink}
        to={item.path}
        onMouseEnter={checkClipped}
        onFocus={checkClipped}
        sx={{
          width: '100%', height: '100%', py: 2.5, px: { xs: 1.5, sm: 2.5 }, display: 'flex', justifyContent: 'flex-start', gap: { xs: 1.5, sm: 2 }, textAlign: 'left', alignItems: 'center', color: 'text.primary', textDecoration: 'none',
          transition: (th) => th.transitions.create(['transform', 'box-shadow']),
          '&:hover': lifted,
          '&:focus-visible': { ...lifted, outline: (th) => `2px solid ${th.palette.primary.main}`, outlineOffset: 2 },
          '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover, &:focus-visible': { transform: 'none' } },
        }}
      >
        <Box sx={{ width: 44, height: 44, borderRadius: 1.5, display: 'grid', placeItems: 'center', flexShrink: 0, color: 'primary.main', bgcolor: (th) => alpha(th.palette.primary.main, 0.08) }}>
          {item.icon}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography ref={titleRef} variant="subtitle2" sx={twoLineTitle}>{t(item.title)}</Typography>
          {(lines === undefined ? [] : lines ?? [{ text: tr('Nothing waiting') }]).slice(0, 2).map((l) => (
            <Typography key={l.text} variant="caption" component="div" color={TONE_COLOR[l.tone] ?? 'text.secondary'} sx={{ overflowWrap: 'anywhere', fontWeight: l.tone ? 600 : undefined }}>{l.text}</Typography>
          ))}
        </Box>
      </Card>
    </Tooltip>
  );
}

export default function Home() {
  const { moduleOff } = usePort();
  const { canOpen } = useRole();
  const t = useT();
  const lines = useTileLines();
  // The side navigation's groups, filtered to the current role; empty groups drop out.
  const groups = navConfig
    .map((g) => ({ title: g.subheader, items: g.items.filter((i) => i.path !== '/' && canOpen(i.path) && !moduleOff(i.path)) }))
    .filter((g) => g.items.length);
  return (
    <>
      <Welcome />
      <Stack spacing={5}>
        {groups.map((g, i) => (
          <Box component="section" key={g.title} aria-labelledby={`home-group-${i}`}>
            <Typography id={`home-group-${i}`} variant="h6" component="h2" sx={{ mb: 2 }}>{t(g.title)}</Typography>
            <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: 'repeat(4, minmax(0,1fr))' } }}>
              {g.items.map((item) => <Tile key={item.path} item={item} lines={item.path in lines ? (lines[item.path].length ? lines[item.path] : null) : undefined} />)}
            </Box>
          </Box>
        ))}
      </Stack>
    </>
  );
}
