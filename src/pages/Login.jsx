import { useEffect, useState } from 'react';
import { Box, Button, Card, Checkbox, FormControlLabel, IconButton, InputAdornment, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import logo from '../assets/blpa-logo.png';
import seliseLogo from '../assets/selise-logo.png';
import portView from '../assets/login-gate-illustration.jpg';
import { KeyboardArrowDownRoundedIcon, VisibilityOffRoundedIcon, VisibilityRoundedIcon } from '../components/icons';
import { useLanguage } from '../i18n/LanguageContext';
import { useSession } from '../SessionContext';

// Filled in so anyone can open the demo with one click; any other email and password work too.
const DEMO_EMAIL = 'demo@ibms.example';
const DEMO_PASSWORD = 'demo-password';

const LANGUAGES = [{ id: 'en', short: 'EN', name: 'English' }, { id: 'bn', short: 'বাং', name: 'বাংলা' }];

function LanguageMenu() {
  const { lang, setLang, t } = useLanguage();
  const [anchor, setAnchor] = useState(null);
  const current = LANGUAGES.find((l) => l.id === lang);
  return (
    <Box sx={{ position: 'absolute', top: 16, right: 16 }}>
      <Button
        color="inherit"
        aria-label={`${t('Language')}: ${current.name}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
        endIcon={<KeyboardArrowDownRoundedIcon />}
        sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'background.neutral' } }}
      >
        {current.short}
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        {LANGUAGES.map((l) => (
          <MenuItem key={l.id} lang={l.id} selected={l.id === lang} onClick={() => { setLang(l.id); setAnchor(null); }}>{l.name}</MenuItem>
        ))}
      </Menu>
    </Box>
  );
}

export default function Login() {
  const { t } = useLanguage();
  const { signIn } = useSession();
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [tried, setTried] = useState(false);
  useEffect(() => { document.title = `${t('Login')} · IBMS`; }, [t]);

  const emailError = tried && !email.trim();
  const passwordError = tried && !password;
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (email.trim() && password) signIn(remember);
  };
  const PasswordIcon = showPassword ? VisibilityOffRoundedIcon : VisibilityRoundedIcon;

  return (
    <Box
      component="main"
      sx={{
        position: 'relative', minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        px: { xs: 2, md: 6, lg: 15 }, py: 10,
        bgcolor: 'background.default',
        // A light illustration, so no overlay: the dark-green title reads on its sky. Anchored to the bottom so the
        // trucks and the gate stay in view on tall phone screens.
        backgroundImage: `url("${portView}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center bottom',
      }}
    >
      <LanguageMenu />
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems="center"
        justifyContent="space-between"
        spacing={{ xs: 4, md: 6 }}
        sx={{ width: '100%', maxWidth: 1680, mb: { md: '8vh' } }}
      >
        {/* The illustration's flag fills roughly the left 13% of the window, about a third of the way down, so
            the title starts past it: 13vw from the window edge, less the row's own side margin. Padding and a
            relative offset, not margins: Stack resets its children's margins. */}
        <Box
          sx={{
            '--flag-clearance': { md: 'max(0px, calc(13vw - 48px))', lg: 'max(0px, calc(13vw - max(120px, (100vw - 1680px) / 2)))' },
            alignSelf: { md: 'flex-start' }, textAlign: { xs: 'center', md: 'left' }, maxWidth: { xs: 600, md: 'calc(600px + var(--flag-clearance))' },
            pl: { md: 'var(--flag-clearance)' }, position: 'relative', top: { md: '-8vh' },
          }}
        >
          <Typography sx={{ color: 'primary.dark', fontWeight: 500, fontSize: { xs: '0.9375rem', md: '1.125rem' }, mb: { xs: 1, md: 1.5 } }}>
            {t('Bangladesh Land Port Authority')}
          </Typography>
          <Typography
            component="h1"
            sx={{ color: 'primary.darker', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.01em', fontSize: { xs: '1.75rem', sm: '2.25rem', md: '2.5rem', lg: '2.75rem', xl: '3.25rem' } }}
          >
            {t('Integrated Border Management System')}
          </Typography>
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mt: { xs: 2, md: 3 }, justifyContent: { xs: 'center', md: 'flex-start' } }}>
            <Typography variant="body2" sx={{ color: 'primary.dark' }}>{t('Developed by')}</Typography>
            <Box component="img" src={seliseLogo} alt="SELISE digital platforms" sx={{ height: 44, width: 'auto', display: 'block' }} />
          </Stack>
        </Box>
        <Card component="form" noValidate onSubmit={submit} sx={{ width: '100%', maxWidth: 400, p: 4, flexShrink: 0, boxShadow: 24 }}>
          <Stack alignItems="center" sx={{ mb: 3, textAlign: 'center' }}>
            <Box component="img" src={logo} alt={t('Bangladesh Land Port Authority')} sx={{ width: 60, height: 60, mb: 2 }} />
            <Typography variant="h6" component="h2">{t('Welcome')}</Typography>
            <Typography variant="body2" color="text.secondary">{t('Login to your account')}</Typography>
          </Stack>
          <Stack spacing={2}>
            <TextField
              required fullWidth type="email" autoComplete="username" label={t('Email Address')}
              value={email} onChange={(e) => setEmail(e.target.value)}
              error={emailError} helperText={emailError ? t('Enter an email address.') : undefined}
            />
            <TextField
              required fullWidth type={showPassword ? 'text' : 'password'} autoComplete="off" label={t('Password')}
              value={password} onChange={(e) => setPassword(e.target.value)}
              error={passwordError} helperText={passwordError ? t('Enter a password.') : undefined}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton edge="end" aria-label={t(showPassword ? 'Hide password' : 'Show password')} onClick={() => setShowPassword((s) => !s)}>
                        <PasswordIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Stack>
          <FormControlLabel
            sx={{ mt: 1, mb: 2 }}
            control={<Checkbox size="small" checked={remember} onChange={(e) => setRemember(e.target.checked)} />}
            label={<Typography variant="body2">{t('Remember me')}</Typography>}
          />
          <Button type="submit" variant="contained" size="large" fullWidth>{t('Login')}</Button>
        </Card>
      </Stack>
    </Box>
  );
}
