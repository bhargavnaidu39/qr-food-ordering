import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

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
    @keyframes kitchenLoginGradient {
      0% {
        background-position: 0% 50%;
      }

      25% {
        background-position: 50% 100%;
      }

      50% {
        background-position: 100% 50%;
      }

      75% {
        background-position: 50% 0%;
      }

      100% {
        background-position: 0% 50%;
      }
    }

    @keyframes kitchenLoginGlow {
      0% {
        transform: translate3d(0, 0, 0) scale(1);
      }

      50% {
        transform: translate3d(50px, -40px, 0) scale(1.08);
      }

      100% {
        transform: translate3d(0, 0, 0) scale(1);
      }
    }

    @keyframes kitchenLoginGlowReverse {
      0% {
        transform: translate3d(0, 0, 0) scale(1);
      }

      50% {
        transform: translate3d(-45px, 45px, 0) scale(0.94);
      }

      100% {
        transform: translate3d(0, 0, 0) scale(1);
      }
    }

    @keyframes kitchenLoginCard {
      from {
        opacity: 0;
        transform: translateY(25px) scale(0.97);
      }

      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes kitchenLoginLogo {
      0% {
        transform: translateY(0);
      }

      50% {
        transform: translateY(-5px);
      }

      100% {
        transform: translateY(0);
      }
    }

    @keyframes kitchenLoginButton {
      0% {
        box-shadow: 0 0 0 0 rgba(168, 85, 247, 0.35);
      }

      70% {
        box-shadow: 0 0 0 10px rgba(168, 85, 247, 0);
      }

      100% {
        box-shadow: 0 0 0 0 rgba(168, 85, 247, 0);
      }
    }

    .kitchen-login-background {
      background-size: 300% 300%;
      animation: kitchenLoginGradient 14s ease infinite;
    }

    .kitchen-login-glow {
      animation: kitchenLoginGlow 10s ease-in-out infinite;
    }

    .kitchen-login-glow-reverse {
      animation: kitchenLoginGlowReverse 12s ease-in-out infinite;
    }

    .kitchen-login-card {
      animation: kitchenLoginCard 0.7s ease-out;
    }

    .kitchen-login-logo {
      animation: kitchenLoginLogo 3s ease-in-out infinite;
    }

    .kitchen-login-button {
      transition:
        transform 0.2s ease,
        box-shadow 0.2s ease,
        filter 0.2s ease;
    }

    .kitchen-login-button:hover:not(:disabled) {
      transform: translateY(-2px);
      filter: brightness(1.08);
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.18);
    }

    .kitchen-login-button:active:not(:disabled) {
      transform: translateY(0);
    }

    .kitchen-login-input {
      transition:
        border-color 0.2s ease,
        box-shadow 0.2s ease,
        transform 0.2s ease;
    }

    .kitchen-login-input:focus {
      transform: translateY(-1px);
      box-shadow: 0 0 0 3px rgba(168, 85, 247, 0.12);
    }
  `;

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">

      <style>{animationStyles}</style>


      {/* =====================================================
          COLORFUL ANIMATED BACKGROUND
      ====================================================== */}

      <div
        className="
          fixed
          inset-0
          kitchen-login-background
          bg-gradient-to-br
          from-orange-300
          via-pink-300
          via-purple-400
          to-blue-400
        "
      />


      {/* Orange glow */}

      <div
        className="
          fixed
          -top-32
          -left-32
          w-96
          h-96
          rounded-full
          bg-orange-400/40
          blur-3xl
          kitchen-login-glow
          pointer-events-none
        "
      />


      {/* Purple glow */}

      <div
        className="
          fixed
          -right-32
          top-1/4
          w-[28rem]
          h-[28rem]
          rounded-full
          bg-purple-600/35
          blur-3xl
          kitchen-login-glow-reverse
          pointer-events-none
        "
      />


      {/* Cyan glow */}

      <div
        className="
          fixed
          -bottom-40
          left-1/3
          w-[30rem]
          h-[30rem]
          rounded-full
          bg-cyan-400/30
          blur-3xl
          kitchen-login-glow
          pointer-events-none
        "
      />


      {/* Pink glow */}

      <div
        className="
          fixed
          top-1/2
          left-1/2
          w-[22rem]
          h-[22rem]
          -translate-x-1/2
          -translate-y-1/2
          rounded-full
          bg-pink-400/25
          blur-3xl
          kitchen-login-glow-reverse
          pointer-events-none
        "
      />


      {/* =====================================================
          LOGIN CARD
      ====================================================== */}

      <form
        onSubmit={handleSubmit}
        className="
          kitchen-login-card
          relative
          z-10
          bg-white/95
          backdrop-blur-sm
          p-8
          rounded-xl
          shadow-2xl
          w-80
          space-y-4
        "
      >

        {/* Logo */}

        <div className="flex justify-center">

          <div
            className="
              kitchen-login-logo
              w-14
              h-14
              rounded-2xl
              bg-gradient-to-br
              from-orange-500
              via-pink-500
              to-purple-600
              flex
              items-center
              justify-center
              shadow-lg
            "
          >

            <span className="text-2xl">
              👨‍🍳
            </span>

          </div>

        </div>


        <h1 className="text-xl font-semibold text-center">
          Kitchen Login
        </h1>


        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="
            kitchen-login-input
            w-full
            border
            rounded-lg
            px-3
            py-2
            outline-none
            focus:border-purple-500
          "
          required
        />


        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="
            kitchen-login-input
            w-full
            border
            rounded-lg
            px-3
            py-2
            outline-none
            focus:border-purple-500
          "
          required
        />


        {error && (
          <p className="text-red-600 text-sm">
            {error}
          </p>
        )}


        <button
          type="submit"
          disabled={submitting}
          className="
            kitchen-login-button
            w-full
            bg-gradient-to-r
            from-purple-600
            via-pink-500
            to-orange-500
            text-white
            rounded-lg
            py-2
            font-medium
            disabled:opacity-50
            disabled:cursor-not-allowed
          "
        >

          {submitting ? (
            <span className="flex items-center justify-center gap-2">

              <span
                className="
                  w-4
                  h-4
                  border-2
                  border-white/40
                  border-t-white
                  rounded-full
                  animate-spin
                "
              />

              Logging in…

            </span>
          ) : (
            'Log in'
          )}

        </button>

      </form>

    </div>
  );
}