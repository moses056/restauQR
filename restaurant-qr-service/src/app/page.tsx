import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        <div className="mb-8">
          <div className="mx-auto w-24 h-24 bg-orange-100 rounded-full flex items-center justify-center mb-6">
            <svg
              className="w-12 h-12 text-orange-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
              />
            </svg>
          </div>
          
          <h1 className="text-4xl font-bold text-gray-800 mb-4">
            Restaurant QR Service
          </h1>
          
          <p className="text-gray-600 text-lg mb-8">
            Service de gestion de restaurant par QR Code
            <br />
            Commandes, additions et support en temps réel
          </p>
        </div>

        <div className="space-y-4">
          <Link
            href="/login"
            className="block w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-4 px-6 rounded-lg shadow-lg transition-all transform hover:scale-105"
          >
            👤 Connexion Staff
          </Link>

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">ou</span>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
            <h2 className="font-semibold text-gray-700 mb-4">
              Vous êtes un client?
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Scannez le QR code sur votre table pour accéder au service
            </p>
            <div className="text-xs text-gray-400">
              Le QR code vous dirigera automatiquement vers la page de commande
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-3 gap-4 text-center">
          <div className="p-4">
            <div className="text-2xl mb-2">🛎️</div>
            <div className="text-xs text-gray-500">Commander</div>
          </div>
          <div className="p-4">
            <div className="text-2xl mb-2">💳</div>
            <div className="text-xs text-gray-500">Addition</div>
          </div>
          <div className="p-4">
            <div className="text-2xl mb-2">⚠️</div>
            <div className="text-xs text-gray-500">Support</div>
          </div>
        </div>
      </div>
    </div>
  );
}
