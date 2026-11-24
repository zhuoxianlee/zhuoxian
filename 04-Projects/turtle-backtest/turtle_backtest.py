"""
海龟交易策略回测 (修正版)
修正点:
  1. 现金不足时部分成交 (原版现金不够直接跳过 → 加仓/入场被吞)
  2. 用开盘价净值计算仓位 (原版用当日收盘价 = 未来函数)
  3. 入场/加仓当日若最低价触及 2N 止损, 当日止损 (保守假设)
  4. 统计完整交易回合、胜率、买入持有最大回撤、现金受限次数
  5. 导出 CSV, 可直接拖进 HTML 回测器
"""
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

# ==========================================
# 1. 参数设置
# ==========================================
TICKER = "QQQ"              # 如 "QQQ", "NVDA", "SPY", 马股 "1295.KL"
START_DATE = "2018-01-01"
END_DATE = "2026-11-01"
CSV_PATH = None             # 若下载失败, 可填本地 CSV 路径 (Date,Open,High,Low,Close,Volume)
EXPORT_CSV = True           # 导出数据供 HTML 回测器使用

PARAMS = dict(
    initial_capital=10000.0,
    entry_window=55,        # 55日突破入场 (海龟系统二)
    exit_window=20,         # 20日跌破离场
    atr_window=20,          # 20日ATR = N
    risk_per_unit=0.01,     # 每单位风险 = 净值 1%
    max_units=4,            # 最多 4 单位
    add_unit_step=0.5,      # 每涨 0.5N 加 1 单位
    stop_loss_n=2.0,        # 2N 止损
    commission_rate=0.001,  # 单边手续费+滑点 0.1%
    allow_partial=True,     # 现金不足时按可买股数部分成交
    same_day_stop=True,     # 入场/加仓当日触及止损即出场 (保守)
)


# ==========================================
# 2. 数据
# ==========================================
def load_data():
    if CSV_PATH:
        df = pd.read_csv(CSV_PATH, parse_dates=["Date"], index_col="Date")
    else:
        import yfinance as yf
        print(f"正在下载 {TICKER} 历史数据...")
        df = yf.download(TICKER, start=START_DATE, end=END_DATE,
                         auto_adjust=True, progress=False)
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)
    df = df[["Open", "High", "Low", "Close", "Volume"]].dropna().copy()
    if df.empty:
        raise SystemExit("没有数据: 检查代码/日期/网络, 或改用 CSV_PATH")
    return df


def add_indicators(df, p):
    df = df.copy()
    prev_close = df["Close"].shift(1)
    tr = pd.concat([df["High"] - df["Low"],
                    (df["High"] - prev_close).abs(),
                    (df["Low"] - prev_close).abs()], axis=1).max(axis=1)
    df["N"] = tr.rolling(p["atr_window"]).mean()
    # shift(1): 只用昨日及之前的数据 → 防未来函数
    df["High_Entry"] = df["High"].rolling(p["entry_window"]).max().shift(1)
    df["Low_Exit"] = df["Low"].rolling(p["exit_window"]).min().shift(1)
    return df.dropna().copy()


# ==========================================
# 3. 回测引擎 (逐日事件驱动)
# ==========================================
def run_backtest(df, p):
    fee = p["commission_rate"]
    s = dict(cash=p["initial_capital"], shares=0.0, units=0, last_entry=0.0,
             stop=0.0, entry_n=0.0, cost_basis=0.0, entry_date=None)
    equity_curve, logs, trades = [], [], []
    cash_limited = 0

    def buy(date, price, target_shares, label, close_p):
        nonlocal cash_limited
        max_sh = s["cash"] / (price * (1 + fee))
        sh = target_shares
        if target_shares > max_sh:
            cash_limited += 1
            if not p["allow_partial"]:
                return False
            sh = max_sh
        if sh <= 1e-6:
            return False
        cost = sh * price * (1 + fee)
        s["cash"] -= cost
        s["shares"] += sh
        s["cost_basis"] += cost
        s["units"] += 1
        s["last_entry"] = price
        # 海龟规则: 所有持仓止损统一移到 最新入场价 - 2N
        s["stop"] = price - p["stop_loss_n"] * s["entry_n"]
        logs.append({"Date": date, "Action": label, "Price": round(price, 2),
                     "Shares": round(sh, 2), "Units": s["units"],
                     "Equity": round(s["cash"] + s["shares"] * close_p, 2)})
        return True

    def sell(date, price, reason):
        proceeds = s["shares"] * price * (1 - fee)
        s["cash"] += proceeds
        pnl = proceeds - s["cost_basis"]
        trades.append({"Entry": s["entry_date"], "Exit": date, "Units": s["units"],
                       "PnL": round(pnl, 2), "Return%": round(pnl / s["cost_basis"] * 100, 2)})
        logs.append({"Date": date, "Action": f"SELL ({reason})", "Price": round(price, 2),
                     "Shares": round(s["shares"], 2), "Units": s["units"],
                     "Equity": round(s["cash"], 2)})
        s.update(shares=0.0, units=0, last_entry=0.0, stop=0.0, cost_basis=0.0, entry_date=None)

    for date, r in df.iterrows():
        o, h, l, c, n = r["Open"], r["High"], r["Low"], r["Close"], r["N"]
        sizing_equity = s["cash"] + s["shares"] * o   # 开盘价净值, 不偷看收盘
        bought = False

        if s["units"] > 0:
            exit_trigger = max(s["stop"], r["Low_Exit"])
            if l <= exit_trigger:
                price = min(o, exit_trigger)              # 跳空低开按开盘价
                reason = "2N止损" if s["stop"] >= r["Low_Exit"] else "20日跌破离场"
                sell(date, price, reason)
            elif s["units"] < p["max_units"]:
                target = s["last_entry"] + p["add_unit_step"] * s["entry_n"]
                if h >= target:
                    price = max(o, target)
                    want = sizing_equity * p["risk_per_unit"] / n
                    bought = buy(date, price, want, f"ADD UNIT #{s['units'] + 1}", c)
        else:
            if h > r["High_Entry"]:
                price = max(o, r["High_Entry"])
                s["entry_n"] = n
                s["entry_date"] = date
                want = sizing_equity * p["risk_per_unit"] / n
                bought = buy(date, price, want, "BUY UNIT #1 (突破)", c)

        if bought and p["same_day_stop"] and l <= s["stop"]:
            sell(date, s["stop"], "当日2N止损")

        equity_curve.append({"Date": date, "Strategy_Equity": s["cash"] + s["shares"] * c,
                             "Close": c, "Exposure": s["shares"] * c / (s["cash"] + s["shares"] * c)})

    res = pd.DataFrame(equity_curve).set_index("Date")
    return res, pd.DataFrame(logs), pd.DataFrame(trades), cash_limited


# ==========================================
# 4. 绩效统计
# ==========================================
def max_drawdown(series):
    return ((series - series.cummax()) / series.cummax()).min() * 100


def report(res, logs, trades, cash_limited, p):
    cap = p["initial_capital"]
    res["Buy_Hold_Equity"] = cap * res["Close"] / res["Close"].iloc[0]
    years = (res.index[-1] - res.index[0]).days / 365.25
    fe, bh = res["Strategy_Equity"].iloc[-1], res["Buy_Hold_Equity"].iloc[-1]
    cagr = ((fe / cap) ** (1 / years) - 1) * 100
    bh_cagr = ((bh / cap) ** (1 / years) - 1) * 100
    ret = res["Strategy_Equity"].pct_change().dropna()
    sharpe = ret.mean() / ret.std() * np.sqrt(252) if ret.std() else 0
    win = (trades["PnL"] > 0).mean() * 100 if not trades.empty else 0

    print("\n" + "=" * 48)
    print(f"海龟交易策略回测报告 ({TICKER}: {res.index[0].date()} 至 {res.index[-1].date()})")
    print("=" * 48)
    print(f"初始本金:          ${cap:,.2f}")
    print(f"策略期末净值:      ${fe:,.2f} (总收益 {(fe / cap - 1) * 100:.2f}%)")
    print(f"策略年化收益:      {cagr:.2f}%")
    print(f"策略最大回撤:      {max_drawdown(res['Strategy_Equity']):.2f}%")
    print(f"夏普比率:          {sharpe:.2f}")
    print(f"平均仓位占用:      {res['Exposure'].mean() * 100:.1f}%")
    print("-" * 48)
    print(f"买入持有期末净值:  ${bh:,.2f} (年化 {bh_cagr:.2f}%)")
    print(f"买入持有最大回撤:  {max_drawdown(res['Buy_Hold_Equity']):.2f}%")
    print("-" * 48)
    print(f"完整交易回合:      {len(trades)} 次  胜率 {win:.1f}%")
    print(f"现金不足受限次数:  {cash_limited} 次 (多=1%风险对该标的太大)")
    print("=" * 48)

    if not logs.empty:
        print("\n最近 10 笔执行记录:")
        print(logs.tail(10).to_string(index=False))

    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(12, 7), sharex=True,
                                   gridspec_kw={"height_ratios": [3, 1]})
    ax1.plot(res.index, res["Strategy_Equity"], label="Turtle Strategy", linewidth=2)
    ax1.plot(res.index, res["Buy_Hold_Equity"], label=f"Buy & Hold ({TICKER})", linestyle="--", alpha=0.7)
    ax1.set_title(f"Turtle Trading Backtest vs Buy & Hold ({TICKER})")
    ax1.set_ylabel("Portfolio Value ($)")
    ax1.legend(); ax1.grid(True, alpha=0.3)
    for col, lab in [("Strategy_Equity", "Turtle"), ("Buy_Hold_Equity", "B&H")]:
        dd = (res[col] / res[col].cummax() - 1) * 100
        ax2.plot(res.index, dd, label=lab)
    ax2.set_ylabel("Drawdown %"); ax2.grid(True, alpha=0.3); ax2.legend()
    plt.tight_layout(); plt.show()


if __name__ == "__main__":
    raw = load_data()
    if EXPORT_CSV and not CSV_PATH:
        raw.to_csv(f"{TICKER}_ohlc.csv", index_label="Date")
        print(f"已导出 {TICKER}_ohlc.csv → 可拖进 HTML 回测器")
    data = add_indicators(raw, PARAMS)
    res, logs, trades, limited = run_backtest(data, PARAMS)
    report(res, logs, trades, limited, PARAMS)
