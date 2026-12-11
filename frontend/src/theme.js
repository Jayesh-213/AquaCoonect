// frontend/src/theme.js
// Unified dark aqua-glass theme so forms, inputs, selects, and dialogs render
// crisply without label clipping or invisible borders.
import { createTheme } from '@mui/material/styles';

const GLASS_BG = 'rgba(13, 27, 51, 0.85)';
const GLASS_BORDER = '1px solid rgba(255, 255, 255, 0.14)';
const GLASS_SHADOW = '0 20px 50px rgba(4, 15, 35, 0.45)';

const theme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#3b82f6', light: '#60a5fa', dark: '#1d4ed8' },
        secondary: { main: '#3d6fd6' },
        background: { default: 'rgba(0,0,0,0)', paper: GLASS_BG },
        text: { primary: '#f1f5f9', secondary: 'rgba(255,255,255,0.68)' },
    },
    shape: { borderRadius: 14 },
    typography: {
        fontFamily: '"Inter", "Roboto", "Segoe UI", system-ui, sans-serif',
        h4: { fontWeight: 800, letterSpacing: '-0.02em' },
        h5: { fontWeight: 700, letterSpacing: '-0.01em' },
        h6: { fontWeight: 700, letterSpacing: '-0.01em' },
        button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
        MuiCssBaseline: {
            styleOverrides: {
                body: {
                    minHeight: '100vh',
                    color: '#f1f5f9',
                    background:
                        'radial-gradient(1200px 600px at 8% -10%, rgba(59,91,181,0.40), transparent),' +
                        'radial-gradient(1000px 700px at 112% 8%, rgba(43,79,162,0.35), transparent),' +
                        'linear-gradient(135deg, #0a1424 0%, #0f2547 48%, #1b3a6b 100%)',
                    backgroundAttachment: 'fixed',
                },
                '::-webkit-scrollbar': { width: 8, height: 8 },
                '::-webkit-scrollbar-thumb': {
                    background: 'rgba(255,255,255,0.28)',
                    borderRadius: 8,
                },
            },
        },
        MuiAppBar: {
            defaultProps: { elevation: 0 },
            styleOverrides: {
                root: {
                    background: 'rgba(10, 22, 45, 0.6)',
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    borderBottom: '1px solid rgba(255,255,255,0.1)',
                    boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundColor: GLASS_BG,
                    backgroundImage: 'none',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    border: GLASS_BORDER,
                    boxShadow: GLASS_SHADOW,
                },
            },
        },
        MuiButton: {
            styleOverrides: {
                root: { borderRadius: 10, paddingInline: 20, paddingBlock: 8 },
                containedPrimary: {
                    background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                    boxShadow: '0 8px 20px rgba(29, 78, 216, 0.35)',
                    '&:hover': { background: 'linear-gradient(135deg, #60a5fa, #2563eb)' },
                },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    borderRadius: 12,
                    color: '#f1f5f9',
                    overflow: 'hidden',
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.18)' },
                    '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.36)' },
                    '&.Mui-focused fieldset': { borderColor: '#60a5fa', borderWidth: '1.5px' },
                    '& input::placeholder, & textarea::placeholder': {
                        color: 'rgba(255,255,255,0.42)',
                        opacity: 1,
                    },
                    '& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus': {
                        WebkitBoxShadow: '0 0 0 100px rgba(21, 38, 68, 0.96) inset',
                        WebkitTextFillColor: '#f1f5f9',
                        caretColor: '#f1f5f9',
                        borderRadius: 'inherit',
                        transition: 'background-color 5000s ease-in-out 0s',
                    },
                },
            },
        },
        MuiInputLabel: {
            styleOverrides: {
                root: {
                    color: 'rgba(255, 255, 255, 0.72)',
                    '&.Mui-focused': { color: '#93c5fd' },
                },
            },
        },
        MuiMenu: {
            styleOverrides: {
                paper: {
                    backgroundColor: 'rgba(13, 27, 51, 0.96)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                },
            },
        },
        MuiChip: {
            styleOverrides: { root: { fontWeight: 600, backdropFilter: 'blur(6px)' } },
        },
        MuiDialog: {
            styleOverrides: {
                paper: {
                    backgroundColor: 'rgba(13, 27, 51, 0.96)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                },
            },
        },
        MuiTab: {
            styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } },
        },
    },
});

export default theme;
