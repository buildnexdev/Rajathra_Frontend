/**
 * Author: Nandhakumar
 * Version: 0.0.5
 * Desc: Centered Rajathra login over a 3D clothing animation
 * Edit Date: 2026-12-16
*/
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { loginRequest } from '../../redux/auth/auth.action';
import { authService } from '../../redux/auth/auth.services';
import { RootState } from '../../redux/store';
import { COMPANY_NAME, COMPANY_TAGLINE } from '../../utils/brand';
import companyLogo from '../../assets/Logo/rajathra-logo-nav.png';
import { isPanelUser, isSuperAdminUser } from '../../utils/access';
import './Login.scss';

// This Function is Used to Navigate to the Panel Page
function safePanelPath(path?: string | null) {
  if (!path || typeof path !== 'string') return null;
  if (!path.startsWith('/panel')) return null;
  return path;
}

// This Type is Used to Define the Mode of the Login Page
type PanelMode = 'login' | 'forgot';

// This Schema is Used to Validate the Login Form
const loginSchema = Yup.object({
  login: Yup.string().trim().required('Phone number is required'),
  password: Yup.string().required('Password is required'),
});

// This Schema is Used to Validate the Forgot Password Form
const forgotStartSchema = Yup.object({
  login: Yup.string().trim().required('Phone number is required'),
});

// This Schema is Used to Validate the Reset Password Form
const forgotResetSchema = Yup.object({
  otp: Yup.string()
    .trim()
    .matches(/^\d{6}$/, 'Enter the 6-digit OTP')
    .required('OTP is required'),
  new_password: Yup.string().min(6, 'At least 6 characters').required('New password is required'),
  new_password_confirmation: Yup.string()
    .oneOf([Yup.ref('new_password')], 'Passwords must match')
    .required('Confirm password'),
});

// This Array is Used to Define the Kids Cards
const KIDS_CARDS = [
  { id: 'kids-tee', label: 'Kids Wear', image: '/login/kids-tee.jpg' },
  { id: 'kids-girl', label: 'Kids Denim', image: '/login/kids-girl.jpg' },
  { id: 'kids-rack', label: 'Kids Casual', image: '/login/kids-rack.jpg' },
  { id: 'kids-frock', label: 'Kids Frock', image: '/login/kids-frock.jpg' },
  { id: 'kids-boy', label: 'Kids Smile', image: '/login/kids-boy.jpg' },
  { id: 'kids-wear', label: 'Kids Jacket', image: '/login/kids-wear.jpg' },
];

// This Object is Used to Define the Side Cards
const SIDE_CARDS = {
  left: [
    { id: 'left-1', image: '/login/kids-tee.jpg', label: 'Kids' },
    { id: 'left-2', image: '/login/men-shirt.jpg', label: 'Shirt' },
    { id: 'left-3', image: '/login/kids-girl.jpg', label: 'Kids' },
  ],
  right: [
    { id: 'right-1', image: '/login/kids-frock.jpg', label: 'Kids' },
    { id: 'right-2', image: '/login/women-dress.jpg', label: 'Dress' },
    { id: 'right-3', image: '/login/kids-wear.jpg', label: 'Kids' },
  ],
};

// This Function is Used to Render the Password Field
function PasswordField({
  name,
  placeholder,
  autoComplete,
}: {
  name: string;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="bnx-password-wrap">
      <Field
        name={name}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder || '••••••••'}
      />
      <button
        type="button"
        className="bnx-password-toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        title={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

// This Component is Used to Render the Login Page
export default function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, loading, error, user } = useSelector((s: RootState) => s.auth);
  const [mode, setMode] = useState<PanelMode>('login');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [forgotLogin, setForgotLogin] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const returnTo = safePanelPath((location.state as { from?: string } | null)?.from);

  useEffect(() => {
    if (isAuthenticated) {
      if (user?.mustChangePassword) {
        toast('Please change your password to continue', { icon: '🔒' });
        navigate('/change-password', { replace: true });
        return;
      }
      toast.success('Login successful');
      if (returnTo && isPanelUser(user) && !isSuperAdminUser(user)) {
        navigate(returnTo, { replace: true });
        return;
      }
      if (isSuperAdminUser(user)) {
        navigate(returnTo?.startsWith('/panel/companies') ? returnTo : '/panel/companies', {
          replace: true,
        });
      } else if (isPanelUser(user)) {
        navigate('/panel', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [isAuthenticated, navigate, user, returnTo]);

  useEffect(() => {
    try {
      const kick = sessionStorage.getItem('auth_kick_reason');
      if (kick) {
        sessionStorage.removeItem('auth_kick_reason');
        toast.error(kick);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    html.classList.add('bnx-login-lock');
    body.classList.add('bnx-login-lock');
    return () => {
      html.classList.remove('bnx-login-lock');
      body.classList.remove('bnx-login-lock');
    };
  }, []);

  const openForgot = () => {
    setMode('forgot');
    setForgotStep('request');
    setForgotLogin('');
    setMaskedEmail('');
  };

  const panelTitle = forgotStep === 'request' ? 'Reset password' : 'Enter OTP';

  const panelLead =
    forgotStep === 'request'
      ? 'We email a one-time OTP to your registered mail.'
      : `Code sent${maskedEmail ? ` to ${maskedEmail}` : ''}. Set a new password.`;

  return (
    <div className="bnx-login">
      <div className="bnx-login-scene" aria-hidden>
        <div className="bnx-login-glow a" />
        <div className="bnx-login-glow b" />
        <div className="bnx-3d-world">
          <div className="bnx-3d-floor" />
          <div className="bnx-3d-ring">
            {KIDS_CARDS.map((item, index) => (
              <div
                key={item.id}
                className="bnx-garment"
                style={{ ['--i' as string]: index }}
              >
                <span className="bnx-hanger" />
                <span className="bnx-photo-card">
                  <img src={item.image} alt="" />
                </span>
                <em>{item.label}</em>
              </div>
            ))}
          </div>
          <div className="bnx-float-rack left">
            {SIDE_CARDS.left.map((item) => (
              <span key={item.id} className="bnx-photo-card">
                <img src={item.image} alt="" />
              </span>
            ))}
          </div>
          <div className="bnx-float-rack right">
            {SIDE_CARDS.right.map((item) => (
              <span key={item.id} className="bnx-photo-card">
                <img src={item.image} alt="" />
              </span>
            ))}
          </div>
        </div>
        <div className="bnx-login-grain" />
      </div>

      <div className="bnx-login-center">
        <div className="bnx-login-card">
          <img src={companyLogo} alt={COMPANY_NAME} className="bnx-login-logo" />
          <p className="bnx-login-slogan">{COMPANY_TAGLINE}</p>

          {mode !== 'login' && (
            <button
              type="button"
              className="bnx-back-link"
              onClick={() => {
                if (mode === 'forgot' && forgotStep === 'reset') setForgotStep('request');
                else setMode('login');
              }}
            >
              <ArrowLeft size={14} /> Back
            </button>
          )}

          {mode !== 'login' && (
            <header className="bnx-login-form-head">
              <h2>{panelTitle}</h2>
              <p>{panelLead}</p>
            </header>
          )}

          {mode === 'login' && (
            <Formik
              initialValues={{ login: '', password: '' }}
              validationSchema={loginSchema}
              onSubmit={(values) => {
                dispatch(loginRequest(values.login.trim(), values.password));
              }}
            >
              <Form className="bnx-login-form" noValidate>
                <label className="bnx-field">
                  <span>Phone number</span>
                  <Field
                    name="login"
                    type="tel"
                    autoComplete="username"
                    placeholder="Enter phone number"
                  />
                  <ErrorMessage name="login" component="em" />
                </label>

                <label className="bnx-field">
                  <span>Password</span>
                  <PasswordField name="password" autoComplete="current-password" placeholder="Enter password" />
                  <ErrorMessage name="password" component="em" />
                </label>

                <div className="bnx-login-row">
                  <button type="button" className="bnx-text-link" onClick={openForgot}>
                    Forgot password?
                  </button>
                </div>

                <button type="submit" className="bnx-login-submit" disabled={loading}>
                  {loading ? 'Signing in…' : 'Login'}
                </button>
              </Form>
            </Formik>
          )}

          {mode === 'forgot' && forgotStep === 'request' && (
            <Formik
              initialValues={{ login: forgotLogin }}
              enableReinitialize
              validationSchema={forgotStartSchema}
              onSubmit={async (values, { setSubmitting }) => {
                try {
                  setBusy(true);
                  const data = await authService.forgotPassword(values.login.trim());
                  setForgotLogin(values.login.trim());
                  setMaskedEmail(data.emailMasked || '');
                  setForgotStep('reset');
                  toast.success(data.message || 'OTP sent to your registered email');
                } catch (e: any) {
                  toast.error(e.response?.data?.message || 'Could not send OTP');
                } finally {
                  setBusy(false);
                  setSubmitting(false);
                }
              }}
            >
              <Form className="bnx-login-form" noValidate>
                <label className="bnx-field">
                  <span>Phone number</span>
                  <Field name="login" type="tel" placeholder="Enter phone number" />
                  <ErrorMessage name="login" component="em" />
                </label>
                <button type="submit" className="bnx-login-submit" disabled={busy}>
                  {busy ? 'Sending OTP…' : 'Send OTP'}
                </button>
              </Form>
            </Formik>
          )}

          {mode === 'forgot' && forgotStep === 'reset' && (
            <Formik
              initialValues={{ otp: '', new_password: '', new_password_confirmation: '' }}
              validationSchema={forgotResetSchema}
              onSubmit={async (values, { setSubmitting }) => {
                try {
                  setBusy(true);
                  const data = await authService.resetPasswordWithOtp({
                    login: forgotLogin,
                    otp: values.otp.trim(),
                    new_password: values.new_password,
                    new_password_confirmation: values.new_password_confirmation,
                  });
                  toast.success(data.message || 'Password updated');
                  setMode('login');
                  setForgotStep('request');
                } catch (e: any) {
                  toast.error(e.response?.data?.message || 'Could not reset password');
                } finally {
                  setBusy(false);
                  setSubmitting(false);
                }
              }}
            >
              <Form className="bnx-login-form" noValidate>
                <label className="bnx-field">
                  <span>OTP</span>
                  <Field name="otp" type="text" inputMode="numeric" placeholder="6-digit code" />
                  <ErrorMessage name="otp" component="em" />
                </label>
                <label className="bnx-field">
                  <span>New password</span>
                  <PasswordField name="new_password" autoComplete="new-password" />
                  <ErrorMessage name="new_password" component="em" />
                </label>
                <label className="bnx-field">
                  <span>Confirm password</span>
                  <PasswordField name="new_password_confirmation" autoComplete="new-password" />
                  <ErrorMessage name="new_password_confirmation" component="em" />
                </label>
                <button type="submit" className="bnx-login-submit" disabled={busy}>
                  {busy ? 'Updating…' : 'Update password'}
                </button>
                <p className="bnx-login-switch">
                  Didn’t get it?{' '}
                  <button
                    type="button"
                    className="bnx-text-link"
                    disabled={busy}
                    onClick={async () => {
                      try {
                        setBusy(true);
                        const data = await authService.forgotPassword(forgotLogin);
                        setMaskedEmail(data.emailMasked || maskedEmail);
                        toast.success('OTP resent');
                      } catch (e: any) {
                        toast.error(e.response?.data?.message || 'Could not resend OTP');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Resend OTP
                  </button>
                </p>
              </Form>
            </Formik>
          )}
        </div>

        <div className="bnx-kids-strip" aria-hidden>
          {KIDS_CARDS.map((item) => (
            <article key={`strip-${item.id}`}>
              <span className="bnx-photo-card">
                <img src={item.image} alt="" />
              </span>
              <em>{item.label}</em>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
