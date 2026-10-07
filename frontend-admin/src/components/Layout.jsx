import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const tabs = [
  { to: '/', label: 'Analytics', end: true },
  { to: '/menu', label: 'Menu' },
  { to: '/categories', label: 'Categories' },
  { to: '/tables', label: 'Tables & QR codes' },
  { to: '/payments', label: 'Payments' },
  { to: '/create-account', label: 'Create Account' },
];

export default function Layout() {
  const { staff, logout } = useAuth();

  const pageAnimationStyles = `
    /* ================================
       BACKGROUND ANIMATIONS
    ================================= */

    @keyframes adminGradientMove {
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

    @keyframes adminPurpleFloat {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(-55px, 45px) scale(1.18);
      }
    }

    @keyframes adminBlueFloat {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(55px, -45px) scale(1.22);
      }
    }

    @keyframes adminOrangeFloat {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(-45px, -55px) scale(1.18);
      }
    }

    @keyframes adminPinkFloat {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(45px, 35px) scale(1.2);
      }
    }

    @keyframes adminCyanFloat {
      0%, 100% {
        transform: translate(0, 0) scale(1);
      }

      50% {
        transform: translate(-35px, 45px) scale(1.15);
      }
    }

    /* ================================
       CONTENT ANIMATIONS
    ================================= */

    @keyframes adminContentIn {
      from {
        opacity: 0;
        transform: translateY(12px);
      }

      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes adminHeaderIn {
      from {
        opacity: 0;
        transform: translateY(-12px);
      }

      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    /* ================================
       ANIMATION CLASSES
    ================================= */

    .admin-animated-background {
      background-size: 300% 300%;
      animation: adminGradientMove 18s ease infinite;
    }

    .admin-purple-glow {
      animation: adminPurpleFloat 9s ease-in-out infinite;
    }

    .admin-blue-glow {
      animation: adminBlueFloat 11s ease-in-out infinite;
    }

    .admin-orange-glow {
      animation: adminOrangeFloat 10s ease-in-out infinite;
    }

    .admin-pink-glow {
      animation: adminPinkFloat 12s ease-in-out infinite;
    }

    .admin-cyan-glow {
      animation: adminCyanFloat 13s ease-in-out infinite;
    }

    .admin-header-animation {
      animation: adminHeaderIn 0.7s ease-out;
    }

    .admin-content-animation {
      animation: adminContentIn 0.8s ease-out;
    }
  `;

  return (
    <>
      <style>{pageAnimationStyles}</style>

      {/* Main animated background */}
      <div
        className="
          relative
          min-h-screen
          overflow-hidden
          bg-black
          admin-animated-background
        "
      >

        {/* =========================================
            COLORFUL ANIMATED BACKGROUND GLOWS
        ========================================== */}

        {/* Purple Glow */}
        <div
          className="
            fixed
            -top-28
            -right-28
            w-96
            h-96
            rounded-full
            bg-purple-600/50
            blur-3xl
            pointer-events-none
            admin-purple-glow
          "
        />

        {/* Blue Glow */}
        <div
          className="
            fixed
            top-1/4
            -left-32
            w-[420px]
            h-[420px]
            rounded-full
            bg-blue-600/45
            blur-3xl
            pointer-events-none
            admin-blue-glow
          "
        />

        {/* Orange Glow */}
        <div
          className="
            fixed
            bottom-[-80px]
            right-1/4
            w-96
            h-96
            rounded-full
            bg-orange-500/40
            blur-3xl
            pointer-events-none
            admin-orange-glow
          "
        />

        {/* Pink Glow */}
        <div
          className="
            fixed
            top-1/2
            left-1/2
            w-80
            h-80
            rounded-full
            bg-pink-600/35
            blur-3xl
            pointer-events-none
            admin-pink-glow
          "
        />

        {/* Cyan Glow */}
        <div
          className="
            fixed
            bottom-1/4
            left-1/3
            w-72
            h-72
            rounded-full
            bg-cyan-500/25
            blur-3xl
            pointer-events-none
            admin-cyan-glow
          "
        />

        {/* =========================================
            HEADER
        ========================================== */}

        <header
          className="
            sticky
            top-0
            z-50
            bg-white/80
            backdrop-blur-xl
            border-b
            border-white/50
            shadow-sm
            admin-header-animation
          "
        >
          <div className="px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">

     {/* Brand */}
<div className="flex items-center gap-3">
  {/* Restaurant Logo */}
  <div
    className="
      w-11
      h-11
      rounded-2xl
      bg-gradient-to-br
      from-orange-500
      via-pink-500
      to-purple-600
      flex
      items-center
      justify-center
      shadow-lg
      shadow-pink-200
      transform
      transition-all
      duration-500
      hover:scale-110
      hover:rotate-3
      animate-pulse
    "
  >
    <div
      className="
        w-7
        h-7
        rounded-full
        bg-white/90
        flex
        items-center
        justify-center
        text-purple-600
        font-black
        text-sm
      "
    >
      S
    </div>
  </div>

  {/* Restaurant Name */}
  <div className="leading-tight">
    <h1
      className="
        text-lg
        sm:text-xl
        font-extrabold
        tracking-[0.18em]
        bg-gradient-to-r
        from-orange-500
        via-pink-500
        to-purple-600
        bg-clip-text
        text-transparent
        animate-pulse
      "
    >
      S P I C E G A R D E N
    </h1>

    <p
      className="
        text-xs
        sm:text-sm
        font-medium
        tracking-wide
        text-gray-600
        mt-1
      "
    >
      ✨ Delicious Food ✨
    </p>
  </div>
</div>
            {/* Admin section */}
            <div className="flex items-center gap-3 sm:gap-5">

              {/* User */}
              <div className="hidden sm:flex items-center gap-3">
                <div
                  className="
                    w-9
                    h-9
                    rounded-full
                    bg-gradient-to-br
                    from-blue-500
                    to-purple-600
                    flex
                    items-center
                    justify-center
                    text-white
                    font-semibold
                    shadow-md
                    transition-transform
                    duration-300
                    hover:scale-110
                  "
                >
                  {staff?.name?.charAt(0)?.toUpperCase() || 'A'}
                </div>

                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    {staff?.name || 'Administrator'}
                  </p>

                  <p className="text-xs text-gray-500">
                    Administrator
                  </p>
                </div>
              </div>

              {/* Logout */}
              <button
                onClick={logout}
                className="
                  group
                  flex
                  items-center
                  gap-2
                  px-3
                  py-2
                  rounded-xl
                  text-sm
                  font-medium
                  text-gray-600
                  bg-gray-100
                  hover:bg-red-50
                  hover:text-red-600
                  transition-all
                  duration-300
                  hover:shadow-sm
                "
              >
                <span className="transition-transform duration-300 group-hover:-translate-x-1">
                  ↪
                </span>

                <span className="hidden sm:inline">
                  Log out
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* =========================================
            NAVIGATION
        ========================================== */}

        <nav
          className="
            sticky
            top-[73px]
            z-40
            bg-white/70
            backdrop-blur-xl
            border-b
            border-white/60
          "
        >
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex gap-2 overflow-x-auto py-2 scrollbar-hide">

              {tabs.map((tab) => (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `
                    group
                    relative
                    flex
                    items-center
                    gap-2
                    whitespace-nowrap
                    px-4
                    py-2.5
                    rounded-xl
                    text-sm
                    font-medium
                    transition-all
                    duration-300

                    ${
                      isActive
                        ? `
                          bg-gradient-to-r
                          from-purple-600
                          to-blue-600
                          text-white
                          shadow-lg
                          shadow-purple-200
                          scale-[1.02]
                        `
                        : `
                          text-gray-600
                          hover:bg-white
                          hover:text-purple-600
                          hover:shadow-sm
                          hover:-translate-y-0.5
                        `
                    }
                  `
                  }
                >
                  <span className="text-base transition-transform duration-300 group-hover:scale-110">
                    {tab.icon}
                  </span>

                  <span>{tab.label}</span>
                </NavLink>
              ))}

              {/* Payment History */}
              <NavLink
                to="/paid-orders"
                className={({ isActive }) =>
                  `
                  group
                  relative
                  flex
                  items-center
                  gap-2
                  whitespace-nowrap
                  px-4
                  py-2.5
                  rounded-xl
                  text-sm
                  font-medium
                  transition-all
                  duration-300

                  ${
                    isActive
                      ? `
                        bg-gradient-to-r
                        from-emerald-500
                        to-teal-600
                        text-white
                        shadow-lg
                        shadow-emerald-200
                        scale-[1.02]
                      `
                      : `
                        text-gray-600
                        hover:bg-white
                        hover:text-emerald-600
                        hover:shadow-sm
                        hover:-translate-y-0.5
                      `
                  }
                `
                }
              >
                <span className="text-base transition-transform duration-300 group-hover:scale-110">
                  📜
                </span>

                <span>Payment History</span>
              </NavLink>

            </div>
          </div>
        </nav>

        {/* =========================================
            PAGE CONTENT
        ========================================== */}

        <main className="relative px-4 sm:px-6 lg:px-8 py-6">

          {/* Content card */}
          <div
            className="
              relative
              max-w-7xl
              mx-auto
              bg-white/70
              backdrop-blur-xl
              rounded-3xl
              border
              border-white/70
              shadow-xl
              shadow-gray-200/40
              p-4
              sm:p-6
              transition-all
              duration-500
              admin-content-animation
            "
          >
            <Outlet />
          </div>

        </main>

      </div>
    </>
  );
}