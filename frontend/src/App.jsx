import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserProvider, Contract, getAddress } from "ethers";
import artifact from "./HasnainKhurramSupplyChain.json";
import "./App.css";

const STUDENT_NAME = "Hasnain Khurram";
/** Polygon PoS Amoy testnet */
const TARGET_CHAIN_ID = 80002n;
const TARGET_CHAIN_HEX = "0x13882";

const STATUS_LABELS = ["Manufactured", "In Transit", "Delivered"];

/**
 * Polygon Amoy enforces a minimum tip (priority fee), often ~25 gwei; MetaMask sometimes
 * suggests ~1–2 gwei, which the RPC rejects. These EIP-1559 fields satisfy the floor.
 */
const AMOY_FEE_OVERRIDES = Object.freeze({
  maxPriorityFeePerGas: 30_000_000_000n, // 30 gwei
  maxFeePerGas: 100_000_000_000n, // 100 gwei (base + tip headroom)
});

function shortAddr(a) {
  if (!a) return "";
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/**
 * Ethers throws "could not coalesce error" when the wallet/RPC returns a JSON-RPC error
 * shape it does not map to a known code; the useful text is usually in `info.error`.
 */
function formatTxError(e, depth = 0) {
  if (e == null) return "Unknown error";
  if (depth > 8) return e.message || String(e);
  const msg = e.message || "";
  if (msg === "could not coalesce error" || e.code === "UNKNOWN_ERROR") {
    const raw = e.info?.error ?? e.error;
    if (raw != null) {
      if (typeof raw === "string") return raw;
      if (typeof raw?.message === "string" && raw.message) return raw.message;
      try {
        const s = JSON.stringify(raw);
        if (s && s !== "{}") return `Provider: ${s}`;
      } catch {
        /* ignore */
      }
    }
    if (e.cause) return formatTxError(e.cause, depth + 1);
    return "Wallet or RPC returned an error that could not be parsed. Ensure Polygon Amoy, enough POL for gas, and check the browser console.";
  }
  if (e.shortMessage) return e.shortMessage;
  if (e.reason) return e.reason;
  if (e.cause) {
    const inner = formatTxError(e.cause, depth + 1);
    if (inner && inner !== "Unknown error") return inner;
  }
  return msg || String(e);
}

function parseContractAddress(raw) {
  const s = (raw || "").trim();
  if (!s) return { ok: false, address: "", error: null };
  const lower = s.toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(lower)) {
    return {
      ok: false,
      address: "",
      error:
        "VITE_CONTRACT_ADDRESS must be a 42-character hex address (0x + 40 hex digits). Check frontend/.env for typos, quotes, or spaces.",
    };
  }
  try {
    return { ok: true, address: getAddress(lower), error: null };
  } catch {
    return { ok: false, address: "", error: "Could not normalize contract address." };
  }
}

export default function App() {
  const parsed = parseContractAddress(import.meta.env.VITE_CONTRACT_ADDRESS);
  const contractAddress = parsed.ok ? parsed.address : "";

  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState("");
  const [chainOk, setChainOk] = useState(false);
  const [error, setError] = useState("");

  const [regName, setRegName] = useState("");
  const [regDesc, setRegDesc] = useState("");
  const [lookupId, setLookupId] = useState("");
  const [product, setProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [pipeline, setPipeline] = useState(null);
  const [contractLoadError, setContractLoadError] = useState(null);
  const [roles, setRoles] = useState(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState("");

  const readContract = useMemo(() => {
    if (!provider || !contractAddress) return null;
    return new Contract(contractAddress, artifact.abi, provider);
  }, [provider, contractAddress]);

  const writeContract = useMemo(() => {
    if (!signer || !contractAddress) return null;
    return new Contract(contractAddress, artifact.abi, signer);
  }, [signer, contractAddress]);

  const refreshChain = useCallback(async () => {
    if (!window.ethereum) return;
    const p = new BrowserProvider(window.ethereum);
    const net = await p.getNetwork();
    setChainOk(net.chainId === TARGET_CHAIN_ID);
  }, []);

  const connectWallet = async () => {
    setError("");
    if (!window.ethereum) {
      setError("Install MetaMask to use this dApp.");
      return;
    }
    try {
      const p = new BrowserProvider(window.ethereum);
      await p.send("eth_requestAccounts", []);
      const s = await p.getSigner();
      const addr = await s.getAddress();
      setProvider(p);
      setSigner(s);
      setAccount(addr);
      await refreshChain();
    } catch (e) {
      setError(formatTxError(e));
    }
  };

  useEffect(() => {
    if (!window.ethereum) return;
    const p = new BrowserProvider(window.ethereum);
    setProvider(p);
    p.send("eth_accounts", []).then(async (accts) => {
      if (accts[0]) {
        const s = await p.getSigner();
        setSigner(s);
        setAccount(accts[0]);
      }
    });
    refreshChain();
    window.ethereum.on?.("chainChanged", () => window.location.reload());
    window.ethereum.on?.("accountsChanged", (accts) => {
      setAccount(accts[0] || "");
    });
  }, [refreshChain]);

  useEffect(() => {
    if (!readContract || !account) {
      setRoles(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [M, D, R, C] = await Promise.all([
          readContract.MANUFACTURER_ROLE(),
          readContract.DISTRIBUTOR_ROLE(),
          readContract.RETAILER_ROLE(),
          readContract.CUSTOMER_ROLE(),
        ]);
        const [m, d, r, c] = await Promise.all([
          readContract.hasRole(M, account),
          readContract.hasRole(D, account),
          readContract.hasRole(R, account),
          readContract.hasRole(C, account),
        ]);
        if (!cancelled) setRoles({ manufacturer: m, distributor: d, retailer: r, customer: c });
      } catch {
        if (!cancelled) setRoles(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [readContract, account]);

  useEffect(() => {
    const envSet = Boolean(import.meta.env.VITE_CONTRACT_ADDRESS?.trim());
    if (!parsed.ok && envSet) {
      setContractLoadError(parsed.error || "Invalid VITE_CONTRACT_ADDRESS.");
      setPipeline(null);
      return;
    }
    if (!readContract || !provider) {
      setPipeline(null);
      return;
    }
    let cancelled = false;
    setContractLoadError(null);
    (async () => {
      try {
        const code = await provider.getCode(contractAddress);
        if (code === "0x") {
          throw new Error(
            "No contract at this address on the network MetaMask is using. Deploy to Polygon Amoy and paste that address into frontend/.env, or switch MetaMask to Amoy (chain 80002)."
          );
        }
        const [distributor, retailer, customer] = await Promise.all([
          readContract.distributor(),
          readContract.retailer(),
          readContract.customer(),
        ]);
        if (!cancelled) {
          setPipeline({ distributor, retailer, customer });
          setContractLoadError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setPipeline(null);
          setContractLoadError(formatTxError(e));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [readContract, provider, contractAddress, parsed.ok, parsed.error, chainOk]);

  const switchToAmoy = async () => {
    setError("");
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: TARGET_CHAIN_HEX }],
      });
    } catch (e) {
      if (e?.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: TARGET_CHAIN_HEX,
              chainName: "Polygon Amoy",
              nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
              rpcUrls: ["https://rpc-amoy.polygon.technology"],
              blockExplorerUrls: ["https://amoy.polygonscan.com"],
            },
          ],
        });
      } else {
        setError(formatTxError(e));
      }
    }
    await refreshChain();
  };

  const loadProduct = async () => {
    if (!readContract || !lookupId) return;
    setError("");
    setBusy(true);
    try {
      const id = BigInt(lookupId);
      const p = await readContract.getProduct(id);
      if (!p.exists) {
        setProduct(null);
        setHistory([]);
        setError("No product with this ID.");
        return;
      }
      setProduct({
        id,
        name: p.name_,
        description: p.description_,
        currentOwner: p.currentOwner,
        status: Number(p.status),
      });
      const h = await readContract.getHistory(id);
      setHistory([...h]);
    } catch (e) {
      setError(formatTxError(e));
    } finally {
      setBusy(false);
    }
  };

  const register = async (e) => {
    e.preventDefault();
    if (!writeContract) return;
    setBusy(true);
    setError("");
    setLog("");
    try {
      const tx = await writeContract.registerProduct(regName, regDesc, AMOY_FEE_OVERRIDES);
      setLog(`Register tx: ${tx.hash}`);
      await tx.wait();
      const next = await readContract.nextProductId();
      setLog(`Registered. Latest product id: ${next.toString()}`);
      setRegName("");
      setRegDesc("");
    } catch (e) {
      setError(formatTxError(e));
    } finally {
      setBusy(false);
    }
  };

  const transfer = async (fn) => {
    if (!writeContract || !product) return;
    setBusy(true);
    setError("");
    try {
      const method = writeContract.getFunction(fn);
      await method.staticCall(product.id);
      const tx = await method(product.id, AMOY_FEE_OVERRIDES);
      setLog(`Tx: ${tx.hash}`);
      await tx.wait();
      await loadProduct();
    } catch (e) {
      console.error("Transfer failed:", e);
      setError(formatTxError(e));
    } finally {
      setBusy(false);
    }
  };

  const transferAction = (() => {
    if (!product || !account || !roles) return null;
    const { currentOwner, status } = product;
    if (currentOwner.toLowerCase() !== account.toLowerCase()) return null;
    if (status === 0 && roles.manufacturer) return "transferToDistributor";
    if (status === 1 && pipeline) {
      const o = currentOwner.toLowerCase();
      const dist = pipeline.distributor.toLowerCase();
      const ret = pipeline.retailer.toLowerCase();
      /**
       * When distributor and retailer are the same address (default deploy uses one wallet for all
       * roles), `currentOwner` does not change across those two steps — the UI must use history.
       */
      if (dist === ret) {
        const last = history.length ? history[history.length - 1] : null;
        const lastAction = last?.action ?? "";
        if (lastAction === "To distributor" && roles.distributor) return "transferToRetailer";
        if (lastAction === "To retailer" && roles.retailer) return "transferToCustomer";
        return null;
      }
      if (o === dist && roles.distributor) return "transferToRetailer";
      if (o === ret && roles.retailer) return "transferToCustomer";
    }
    return null;
  })();

  return (
    <div className="app">
      <header className="bar">
        <div className="brand">
          <span className="title">Supply Chain DApp</span>
          <span className="name">{STUDENT_NAME}</span>
        </div>
        <div className="wallet">
          {account ? (
            <>
              <span className="addr">{shortAddr(account)}</span>
              {!chainOk && (
                <button type="button" className="warn" onClick={switchToAmoy}>
                  Switch to Polygon Amoy
                </button>
              )}
            </>
          ) : (
            <button type="button" onClick={connectWallet}>
              Connect wallet
            </button>
          )}
        </div>
      </header>

      <main className="main">
        {!import.meta.env.VITE_CONTRACT_ADDRESS?.trim() && (
          <p className="banner error">
            Set <code>VITE_CONTRACT_ADDRESS</code> in <code>frontend/.env</code> after deploying the contract, then restart{" "}
            <code>npm run dev</code>.
          </p>
        )}

        {error && <p className="banner error">{error}</p>}
        {log && <p className="banner ok">{log}</p>}

        <section className="card">
          <h2>Pipeline addresses (on-chain)</h2>
          {contractAddress && (
            <p className="muted contract-addr">
              Using contract: <code>{contractAddress}</code>
            </p>
          )}
          {contractLoadError && <p className="banner error">{contractLoadError}</p>}
          {pipeline ? (
            <ul className="mono-list">
              <li>Distributor: {pipeline.distributor}</li>
              <li>Retailer: {pipeline.retailer}</li>
              <li>Customer: {pipeline.customer}</li>
            </ul>
          ) : (
            !contractLoadError &&
            !parsed.error && (
              <p>
                {contractAddress
                  ? "Loading pipeline from chain…"
                  : "Set VITE_CONTRACT_ADDRESS in frontend/.env (see banner above)."}
              </p>
            )
          )}
        </section>

        {account && roles && (
          <section className="card">
            <h2>Your roles</h2>
            <p>
              {[
                roles.manufacturer && "Manufacturer",
                roles.distributor && "Distributor",
                roles.retailer && "Retailer",
                roles.customer && "Customer",
              ]
                .filter(Boolean)
                .join(", ") || "None (read-only)"}
            </p>
          </section>
        )}

        {roles?.manufacturer && chainOk && (
          <section className="card">
            <h2>Register product (Manufacturer)</h2>
            <form onSubmit={register}>
              <label>
                Name
                <input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  required
                  placeholder="Product name"
                />
              </label>
              <label>
                Description
                <textarea
                  value={regDesc}
                  onChange={(e) => setRegDesc(e.target.value)}
                  rows={3}
                  placeholder="Description"
                />
              </label>
              <button type="submit" disabled={busy || !writeContract}>
                Register
              </button>
            </form>
          </section>
        )}

        <section className="card">
          <h2>Lookup product</h2>
          <div className="row">
            <input
              type="text"
              inputMode="numeric"
              placeholder="Product ID"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
            <button type="button" onClick={loadProduct} disabled={busy || !lookupId}>
              Load
            </button>
          </div>

          {product && (
            <div className="product">
              <h3>#{product.id.toString()} {product.name}</h3>
              <p>{product.description}</p>
              <p>
                <strong>Current owner:</strong> {product.currentOwner}
              </p>
              <p>
                <strong>Status:</strong> {STATUS_LABELS[product.status] ?? product.status}
              </p>
              {transferAction && (
                <button
                  type="button"
                  onClick={() => transfer(transferAction)}
                  disabled={busy}
                >
                  {transferAction === "transferToDistributor" && "Transfer to distributor"}
                  {transferAction === "transferToRetailer" && "Transfer to retailer"}
                  {transferAction === "transferToCustomer" && "Deliver to customer"}
                </button>
              )}
            </div>
          )}
        </section>

        {history.length > 0 && (
          <section className="card">
            <h2>Audit trail</h2>
            <table className="hist">
              <thead>
                <tr>
                  <th>From</th>
                  <th>To</th>
                  <th>Status</th>
                  <th>Action</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row, i) => (
                  <tr key={i}>
                    <td className="mono">{shortAddr(row.fromAddr) || "—"}</td>
                    <td className="mono">{shortAddr(row.toAddr)}</td>
                    <td>{STATUS_LABELS[Number(row.status)]}</td>
                    <td>{row.action}</td>
                    <td className="mono">
                      {new Date(Number(row.timestamp) * 1000).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>

      <footer className="bar foot">
        <span>Supply Chain Management — {STUDENT_NAME}</span>
        <span className="muted">Polygon Amoy (chain {TARGET_CHAIN_ID.toString()})</span>
      </footer>
    </div>
  );
}
