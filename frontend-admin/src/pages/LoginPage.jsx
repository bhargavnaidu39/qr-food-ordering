import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  const animationStyles = `
    @keyframes loginCardIn {
      from {
        opacity: 0;
        transform: translateY(30px) scale(0.96);
      }

      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes floatBlue {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(30px, -35px) scale(1.12);
      }
    }

    @keyframes floatPurple {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(-35px, 30px) scale(1.15);
      }
    }

    @keyframes floatCyan {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(25px, 25px) scale(1.1);
      }
    }

    @keyframes buttonPulse {
      0%, 100% {
        box-shadow: 0 8px 20px rgba(37, 99, 235, 0.25);
      }

      50% {
        box-shadow: 0 12px 30px rgba(37, 99, 235, 0.4);
      }
    }

    @keyframes loadingSpin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    .login-card-animation {
      animation: loginCardIn 0.7s ease-out;
    }

    .login-blue-glow {
      animation: floatBlue 9s ease-in-out infinite;
    }

    .login-purple-glow {
      animation: floatPurple 11s ease-in-out infinite;
    }

    .login-cyan-glow {
      animation: floatCyan 10s ease-in-out infinite;
    }

    .login-button-animation {
      animation: buttonPulse 3s ease-in-out infinite;
    }

    .login-spinner {
      animation: loadingSpin 0.8s linear infinite;
    }
  `;

  return (
    <>
      <style>{animationStyles}</style>

      <div
        className="
          relative
          min-h-screen
          overflow-hidden
          flex
          items-center
          justify-center
          bg-gradient-to-br
          from-blue-100
          via-sky-100
          to-blue-200
          px-4
        "
      >

        {/* Animated blue glow */}
        <div
          className="
            fixed
            -top-24
            -right-24
            w-80
            h-80
            rounded-full
            bg-blue-400/30
            blur-3xl
            pointer-events-none
            login-blue-glow
          "
        />

        {/* Animated purple glow */}
        <div
          className="
            fixed
            -bottom-24
            -left-24
            w-96
            h-96
            rounded-full
            bg-purple-400/25
            blur-3xl
            pointer-events-none
            login-purple-glow
          "
        />

        {/* Animated cyan glow */}
        <div
          className="
            fixed
            top-1/3
            right-1/4
            w-64
            h-64
            rounded-full
            bg-cyan-300/25
            blur-3xl
            pointer-events-none
            login-cyan-glow
          "
        />

        {/* Login Card */}
        <form
          onSubmit={handleSubmit}
          className="
            relative
            z-10
            bg-white/90
            backdrop-blur-xl
            p-8
            rounded-2xl
            shadow-2xl
            shadow-blue-200/60
            border
            border-white
            w-80
            space-y-4
            login-card-animation
          "
        >

          {/* Logo */}
          <div className="flex justify-center mb-2">
            <div
              className="
                w-14
                h-14
                rounded-2xl
                bg-gradient-to-br
                from-blue-600
                to-purple-600
                flex
                items-center
                justify-center
                text-2xl
                shadow-lg
                shadow-blue-200
                transition-all
                duration-300
                hover:scale-110
                hover:rotate-3
              "
            >
              🍴
            </div>
          </div>

          <h1 className="text-xl font-semibold text-center text-gray-900">
            Admin Login
          </h1>

          <p className="text-center text-sm text-gray-500">
            Sign in to manage your restaurant
          </p>

          {/* Email */}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="
              w-full
              border
              border-gray-200
              rounded-lg
              px-3
              py-2
              outline-none
              transition-all
              duration-300
              focus:border-blue-500
              focus:ring-4
              focus:ring-blue-100
              focus:-translate-y-0.5
            "
            required
          />

          {/* Password */}
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="
              w-full
              border
              border-gray-200
              rounded-lg
              px-3
              py-2
              outline-none
              transition-all
              duration-300
              focus:border-blue-500
              focus:ring-4
              focus:ring-blue-100
              focus:-translate-y-0.5
            "
            required
          />

          {/* Error */}
          {error && (
            <p
              className="
                text-red-600
                text-sm
                bg-red-50
                border
                border-red-100
                rounded-lg
                px-3
                py-2
              "
            >
              {error}
            </p>
          )}

          <div className="text-center pt-1">
            <Link to="/setup-admin" className="text-sm font-medium text-purple-600 hover:text-purple-700 hover:underline">
              First time here? Create the first Admin account
            </Link>
          </div>

          {/* Login Button */}
          <button
            type="submit"
            disabled={submitting}
            className="
              group
              w-full
              bg-gradient-to-r
              from-blue-600
              to-blue-700
              hover:from-blue-700
              hover:to-purple-700
              text-white
              rounded-lg
              py-2.5
              font-medium
              transition-all
              duration-300
              hover:-translate-y-1
              hover:shadow-xl
              active:translate-y-0
              disabled:opacity-50
              disabled:cursor-not-allowed
              disabled:hover:translate-y-0
              login-button-animation
            "
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2">
                <span
                  className="
                    inline-block
                    w-4
                    h-4
                    border-2
                    border-white/40
                    border-t-white
                    rounded-full
                    login-spinner
                  "
                />

                Logging in…
              </span>
            ) : (
              <span className="transition-transform duration-300 group-hover:scale-105">
                Log in
              </span>
            )}
          </button>

        </form>
      </div>
    </>
  );
}