import { useEffect, useState } from 'react';
import { Box, Button, Card, Checkbox, FormControlLabel, IconButton, InputAdornment, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import logo from '../assets/blpa-logo.png';
import portView from '../assets/login-port.webp';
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
        position: 'relative', minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2, py: 10,
        bgcolor: 'background.default', overflow: 'hidden', isolation: 'isolate',
        // The photo sits on its own layer so it can be blurred without blurring the card.
        '&::before': {
          content: '""', position: 'absolute', inset: 0, zIndex: -1,
          // A black overlay calms the photo, so the card and the language button stand out; a little stronger in dark mode.
          backgroundImage: ({ palette }) => {
            const overlay = alpha(palette.common.black, palette.mode === 'dark' ? 0.65 : 0.5);
            return `linear-gradient(${overlay}, ${overlay}), url("${portView}")`;
          },
          backgroundSize: 'cover',
          // The top of the photo is sky; anchor low so the trucks and sheds stay in view on wide screens.
          backgroundPosition: 'center 75%',
          // A light blur softens truck names; the slight zoom hides the soft, see-through edges a blur leaves.
          filter: 'blur(3px)', transform: 'scale(1.03)',
        },
      }}
    >
      <LanguageMenu />
      <Card component="form" noValidate onSubmit={submit} sx={{ width: '100%', maxWidth: 368, p: 3.5 }}>
        <Stack alignItems="center" sx={{ mb: 3, textAlign: 'center' }}>
          <Box component="img" src={logo} alt={t('Bangladesh Land Port Authority')} sx={{ width: 60, height: 60, mb: 2 }} />
          <Typography variant="h6" component="h1">{t('Welcome')}</Typography>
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
    </Box>
  );
}
