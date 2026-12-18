/**
 * Network indicator badge (#135).
 *
 * Shows a persistent badge in the header indicating whether the player
 * is connected to Testnet or Mainnet.
 */

import { useState, useEffect } from 'react';
import { StarboundClient } from '@starbound-realms/sdk';

export interface ContractAddresses {
  galaxyMap?: string;
  resources?: string;
  fleet?: string;
  battle?: string;
}

interface NetworkIndicatorProps {
  client: StarboundClient | null;
  contracts?: ContractAddresses;
}

const CONTRACT_LABELS: { key: keyof ContractAddresses; label: string; envKey: string }[] = [
  { key: 'galaxyMap', label: 'Galaxy Map', envKey: 'VITE_CONTRACT_GALAXY_MAP' },
  { key: 'resources', label: 'Resources', envKey: 'VITE_CONTRACT_RESOURCES' },
  { key: 'fleet', label: 'Fleet', envKey: 'VITE_CONTRACT_FLEET' },
  { key: 'battle', label: 'Battle', envKey: 'VITE_CONTRACT_BATTLE' },
];

export function NetworkIndicator({ client, contracts }: NetworkIndicatorProps) {
  const [networkInfo, setNetworkInfo] = useState<{
    network: string;
  } | null>(null);
  const [showContracts, setShowContracts] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (client) {
      const info = client.getNetworkInfo();
      setNetworkInfo(info);
    }
  }, [client]);

  if (!networkInfo) {
    return null;
  }

  const isTestnet = networkInfo.network === 'testnet';
  const isMainnet = networkInfo.network === 'mainnet';

  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  const entries = CONTRACT_LABELS.map(({ key, label, envKey }) => ({
    key,
    label,
    address: contracts?.[key] ?? env[envKey] ?? '',
  })).filter((entry) => Boolean(entry.address));

  const handleCopy = async (key: string, address: string) => {
    try {
      await navigator.clipboard?.writeText(address);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts.
    }
  };

  return (
    <div className="relative inline-flex items-center gap-2">
      <div
        data-testid="network-indicator"
        className={`
          inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold
          ${isTestnet
            ? 'bg-amber-100 text-amber-800 border border-amber-200'
            : isMainnet
              ? 'bg-green-100 text-green-800 border border-green-200'
              : 'bg-gray-100 text-gray-800 border border-gray-200'
          }
        `}
      >
        <span
          className={`w-2 h-2 rounded-full ${
            isTestnet
              ? 'bg-amber-500'
              : isMainnet
                ? 'bg-green-500'
                : 'bg-gray-500'
          }`}
        />
        {isTestnet ? 'Testnet' : isMainnet ? 'Mainnet' : 'Unknown'}
      </div>

      {entries.length > 0 && (
        <button
          type="button"
          aria-expanded={showContracts}
          aria-label="Contract addresses"
          onClick={() => setShowContracts((open) => !open)}
          className="rounded border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
        >
          Contracts
        </button>
      )}

      {showContracts && entries.length > 0 && (
        <div
          role="region"
          aria-label="Contract addresses"
          className="absolute left-0 top-full z-50 mt-1 w-72 rounded-md border border-gray-200 bg-white p-2 shadow-lg"
        >
          <ul className="space-y-1.5 text-xs">
            {entries.map(({ key, label, address }) => (
              <li key={key} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-800">{label}</div>
                  <div className="truncate font-mono text-gray-500">{address}</div>
                </div>
                <button
                  type="button"
                  aria-label={`Copy ${label} address`}
                  onClick={() => void handleCopy(key, address)}
                  className="shrink-0 rounded border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                >
                  {copiedKey === key ? 'Copied!' : 'Copy'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default NetworkIndicator;
