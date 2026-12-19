const BASE_CHAIN_ID = "0x2105";
const BASE_CHAIN = {
  chainId: BASE_CHAIN_ID,
  chainName: "Base",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://mainnet.base.org"],
  blockExplorerUrls: ["https://basescan.org"],
};

const connectButton = document.querySelector("#connect-button");
const switchButton = document.querySelector("#switch-button");
const statusMessage = document.querySelector("#status");
const accountCount = document.querySelector("#account-count");
const accountList = document.querySelector("#account-list");

let provider = null;
let accounts = [];
let chainId = null;

function setStatus(message) {
  statusMessage.textContent = message;
}

function formatBalance(value) {
  const wei = BigInt(value);
  const whole = wei / 10n ** 18n;
  const fraction = (wei % 10n ** 18n)
    .toString()
    .padStart(18, "0")
    .slice(0, 5)
    .replace(/0+$/, "");

  return `${whole.toLocaleString()}${fraction ? `.${fraction}` : ".0"} ETH`;
}

function renderEmpty(message) {
  const empty = document.createElement("div");
  empty.className = "empty-state";

  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "↗";

  const text = document.createElement("p");
  text.textContent = message;

  empty.append(icon, text);
  accountList.replaceChildren(empty);
}

async function renderAccounts() {
  accountCount.textContent = `${accounts.length} connected`;
  switchButton.hidden = !accounts.length || chainId === BASE_CHAIN_ID;

  if (!accounts.length) {
    renderEmpty("Connect your wallet to see your accounts here.");
    return;
  }

  if (chainId !== BASE_CHAIN_ID) {
    renderEmpty("Switch your wallet to Base to view balances.");
    return;
  }

  const cards = await Promise.all(
    accounts.map(async (address, index) => {
      const card = document.createElement("article");
      card.className = "account-card";

      const info = document.createElement("div");
      info.className = "account-info";

      const label = document.createElement("p");
      label.className = "account-label";
      label.textContent = `Account ${index + 1}`;

      const accountAddress = document.createElement("p");
      accountAddress.className = "account-address";
      accountAddress.textContent = address;

      const balance = document.createElement("span");
      balance.className = "account-balance";
      balance.textContent = "Loading…";
      info.append(label, accountAddress);
      card.append(info, balance);

      try {
        const value = await provider.request({
          method: "eth_getBalance",
          params: [address, "latest"],
        });
        balance.textContent = formatBalance(value);
      } catch {
        balance.textContent = "Balance unavailable";
      }

      return card;
    }),
  );

  accountList.replaceChildren(...cards);
}

async function updateWalletState(nextAccounts = accounts) {
  accounts = nextAccounts;
  chainId = provider ? await provider.request({ method: "eth_chainId" }) : null;
  await renderAccounts();

  if (!provider) {
    setStatus("No browser wallet detected. Install a wallet extension to connect.");
  } else if (!accounts.length) {
    setStatus("Your wallet stays in control. This app only reads account addresses and balances.");
  } else if (chainId !== BASE_CHAIN_ID) {
    setStatus("Your wallet is connected on another network. Switch to Base to view balances.");
  } else {
    setStatus(`Connected ${accounts.length} account${accounts.length === 1 ? "" : "s"}.`);
  }
}

async function connectWallet() {
  if (!provider) {
    setStatus("No browser wallet detected. Install a wallet extension to connect.");
    return;
  }

  connectButton.disabled = true;
  connectButton.textContent = "Connecting…";
  try {
    const grantedAccounts = await provider.request({ method: "eth_requestAccounts" });
    await updateWalletState(grantedAccounts);
  } catch (error) {
    if (error?.code === 4001) {
      setStatus("Connection request was declined in your wallet.");
    } else {
      setStatus("Could not connect to the wallet. Check the extension and try again.");
    }
  } finally {
    connectButton.disabled = false;
    connectButton.textContent = accounts.length ? "Manage wallet access" : "Connect wallet";
  }
}

async function switchToBase() {
  if (!provider) return;

  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BASE_CHAIN_ID }],
    });
  } catch (error) {
    if (error?.code === 4902) {
      try {
        await provider.request({
          method: "wallet_addEthereumChain",
          params: [BASE_CHAIN],
        });
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BASE_CHAIN_ID }],
        });
      } catch (addOrSwitchError) {
        setStatus(
          addOrSwitchError?.code === 4001
            ? "Network switch was declined in your wallet."
            : "Could not add or switch to Base in the wallet.",
        );
        return;
      }
    } else if (error?.code === 4001) {
      setStatus("Network switch was declined in your wallet.");
      return;
    } else {
      setStatus("Could not switch networks. Try selecting Base in your wallet.");
      return;
    }
  }

  await updateWalletState();
}

connectButton.addEventListener("click", connectWallet);
switchButton.addEventListener("click", switchToBase);

if (window.ethereum) {
  provider = window.ethereum;
  provider.on?.("accountsChanged", (nextAccounts) => {
    updateWalletState(nextAccounts).catch(() => {
      setStatus("Could not refresh wallet accounts.");
    });
    connectButton.textContent = nextAccounts.length ? "Manage wallet access" : "Connect wallet";
  });
  provider.on?.("chainChanged", () => {
    updateWalletState().catch(() => {
      setStatus("Could not refresh the wallet network.");
    });
  });

  provider
    .request({ method: "eth_accounts" })
    .then(updateWalletState)
    .catch(() => setStatus("Could not check wallet access."));
} else {
  setStatus("No browser wallet detected. Install a wallet extension to connect.");
}
