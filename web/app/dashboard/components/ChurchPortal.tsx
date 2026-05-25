// web/app/dashboard/components/ChurchPortal.tsx
import { ThemeToggle } from "./ThemeToggle";
import { signOut } from "../../../auth";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { revalidatePath } from "next/cache";
import { ChurchClient } from "./ChurchClient";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const INCOME_CATEGORIES = [
  "Monthly Subscription", "Holi Mass", "Sunday Collection", "Auctions", "Vault", 
  "Agricultural Income", "Rent", "Donation- Specific purpose", "Grant - Church, School etc.", 
  "Bank intrest , Savings & FD", "Exclusive Income", "Capital Income. Loan, Land sale", 
  "Bank Withdrawal", "Mision Sunday/ Good Friday, Specific Collection", "Other Income"
];

const EXPENSE_CATEGORIES = [
  "Pastoral Ministry", "Church Feast", "Family Ministry", "BCC", "Youth Ministry", 
  "Laity Ministry", "Social Service Ministry", "Education Ministry", "Fisheries", 
  "Maintenance", "Agricultural Expenses", "Capital Expenses", "Salary & Allowances", 
  "Tax and Fees", "Contribution to Dioces/Forane", "Other Expenses", "Bank Deposit"
];

export async function ChurchPortal({ session }: { session: any }) {
  const { name, role, parishId, substationId, foraneId, archdioceseId } = session.user;

  let incomes = [];
  let expenses = [];
  let bankStatements = []; 
  
  const isViewOnly = role === "FORANE_ADMIN" || role === "ARCHDIOCESE_ADMIN";

  const viewInclude = {
    parish: { include: { forane: true } },
    substation: { include: { parish: { include: { forane: true } } } }
  };

  if (role === "ARCHDIOCESE_ADMIN") {
    let foranes = [];
    if (archdioceseId) {
      foranes = await prisma.forane.findMany({ where: { archdioceseId } });
    } else {
      foranes = await prisma.forane.findMany(); 
    }
    const foraneIds = foranes.map(f => f.id);
    const parishes = await prisma.parish.findMany({ where: { foraneId: { in: foraneIds } }, include: { substations: true } });
    
    const parishIds = parishes.map(p => p.id);
    const subIds = parishes.flatMap(p => p.substations.map(s => s.id));

    incomes = await prisma.income.findMany({ where: { OR: [{ parishId: { in: parishIds } }, { substationId: { in: subIds } }], status: "SUBMITTED" }, include: viewInclude });
    expenses = await prisma.expense.findMany({ where: { OR: [{ parishId: { in: parishIds } }, { substationId: { in: subIds } }], status: "SUBMITTED" }, include: viewInclude });
    bankStatements = await prisma.bankStatement.findMany({ where: { OR: [{ parishId: { in: parishIds } }, { substationId: { in: subIds } }], status: "SUBMITTED" }, include: viewInclude, orderBy: { createdAt: 'desc' } });
  } 
  else if (role === "FORANE_ADMIN" && foraneId) {
    const parishesInForane = await prisma.parish.findMany({ where: { foraneId }, include: { substations: true } });
    const parishIds = parishesInForane.map(p => p.id);
    const subIds = parishesInForane.flatMap(p => p.substations.map(s => s.id));

    incomes = await prisma.income.findMany({ where: { OR: [{ parishId: { in: parishIds } }, { substationId: { in: subIds } }], status: "SUBMITTED" }, include: viewInclude });
    expenses = await prisma.expense.findMany({ where: { OR: [{ parishId: { in: parishIds } }, { substationId: { in: subIds } }], status: "SUBMITTED" }, include: viewInclude });
    bankStatements = await prisma.bankStatement.findMany({ where: { OR: [{ parishId: { in: parishIds } }, { substationId: { in: subIds } }], status: "SUBMITTED" }, include: viewInclude, orderBy: { createdAt: 'desc' } });
  } 
  else if (parishId) {
    incomes = await prisma.income.findMany({ where: { parishId } });
    expenses = await prisma.expense.findMany({ where: { parishId } });
    bankStatements = await prisma.bankStatement.findMany({ where: { parishId }, orderBy: { createdAt: 'desc' } });
  } else if (substationId) {
    incomes = await prisma.income.findMany({ where: { substationId } });
    expenses = await prisma.expense.findMany({ where: { substationId } });
    bankStatements = await prisma.bankStatement.findMany({ where: { substationId }, orderBy: { createdAt: 'desc' } });
  }

  const mappedBankStatements = bankStatements.map((bs: any) => {
    const isSubstation = !!bs.substationId;
    const foraneName = bs.parish?.forane?.name || bs.substation?.parish?.forane?.name || "Unknown Forane";
    const parishName = bs.substation?.parish?.name || bs.parish?.name || "Unknown Parish";
    const sourceName = bs.substation?.name || bs.parish?.name || "Unknown Source";

    return {
      ...bs,
      source: sourceName,
      forane: foraneName,
      hierarchy: {
        type: isSubstation ? "SUBSTATION" : "PARISH",
        foraneName: foraneName,
        parishName: parishName,
        substationName: isSubstation ? sourceName : null
      }
    };
  });

  const groupedMap = new Map();
  [...incomes.map(i => ({...i, type: 'INCOME'})), ...expenses.map(e => ({...e, type: 'EXPENSE'}))].forEach(item => {
    const id = item.groupId || item.id; 
    if (!groupedMap.has(id)) {
      const isSubstation = !!item.substationId;
      const foraneName = item.parish?.forane?.name || item.substation?.parish?.forane?.name || "Unknown Forane";
      const parishName = item.substation?.parish?.name || item.parish?.name || "Unknown Parish";
      const sourceName = item.substation?.name || item.parish?.name || "Unknown Source";

      groupedMap.set(id, {
        groupId: id, status: item.status, date: item.date, financialYear: item.financialYear,
        voucherNumber: item.voucherNumber, transactionMode: item.transactionMode,
        source: sourceName, forane: foraneName, 
        hierarchy: {
          type: isSubstation ? "SUBSTATION" : "PARISH",
          foraneName: foraneName, parishName: parishName,
          substationName: isSubstation ? sourceName : null
        },
        items: [], totalIncome: 0, totalExpense: 0,
        createdAt: item.createdAt // Track system time for ledger too
      });
    }
    const group = groupedMap.get(id);
    group.items.push(item);
    if (item.type === 'INCOME') group.totalIncome += Number(item.amount);
    else group.totalExpense += Number(item.amount);
  });
  
  const groupedLedger = Array.from(groupedMap.values()).sort((a: any, b: any) => b.createdAt - a.createdAt);
  const totalIncome = groupedLedger.reduce((sum, g: any) => sum + g.totalIncome, 0);
  const totalExpense = groupedLedger.reduce((sum, g: any) => sum + g.totalExpense, 0);

  async function handleBulkEntry(formData: FormData) {
    "use server";
    const existingGroupId = formData.get("existingGroupId") as string;
    const submitType = formData.get("submitAction") as "DRAFT" | "SUBMITTED";
    const groupId = existingGroupId || crypto.randomUUID(); 
    const baseData = {
      groupId, status: submitType, financialYear: formData.get("financialYear") as string,
      date: new Date(formData.get("date") as string), voucherNumber: formData.get("voucherNumber") as string,
      transactionMode: formData.get("transactionMode") as string, parishId, substationId
    };

    if (existingGroupId) {
      await prisma.income.deleteMany({ where: { groupId: existingGroupId } });
      await prisma.expense.deleteMany({ where: { groupId: existingGroupId } });
    }
    for (const cat of INCOME_CATEGORIES) {
      const amount = formData.get(`inc_${cat}`);
      if (amount && Number(amount) > 0) await prisma.income.create({ data: { ...baseData, category: cat, amount: Number(amount) } });
    }
    for (const cat of EXPENSE_CATEGORIES) {
      const amount = formData.get(`exp_${cat}`);
      if (amount && Number(amount) > 0) await prisma.expense.create({ data: { ...baseData, category: cat, amount: Number(amount) } });
    }
    revalidatePath("/dashboard");
  }

  // --- UPDATED: Handles Both CREATE and UPDATE (Drafts) ---
  async function handleBankStatement(formData: FormData) {
    "use server";
    const existingBankId = formData.get("existingBankId") as string;
    const submitType = formData.get("submitAction") as "DRAFT" | "SUBMITTED";
    
    const data = {
      financialYear: formData.get("financialYear") as string,
      date: new Date(formData.get("date") as string),
      
      savingsBankName: formData.get("savingsBankName") as string,
      savingsAccountNo: formData.get("savingsAccountNo") as string,
      savingsBalance: Number(formData.get("savingsBalance")),
      savingsDeposit: Number(formData.get("savingsDeposit")),
      savingsWithdrawal: Number(formData.get("savingsWithdrawal")),
      savingsTotal: Number(formData.get("savingsTotal")),

      fdBankName: formData.get("fdBankName") as string,
      fdAccountNo: formData.get("fdAccountNo") as string,
      fdBalance: Number(formData.get("fdBalance")),
      fdDeposit: Number(formData.get("fdDeposit")),
      fdWithdrawal: Number(formData.get("fdWithdrawal")),
      fdTotal: Number(formData.get("fdTotal")),

      status: submitType,
      parishId, 
      substationId
    };

    if (existingBankId) {
      await prisma.bankStatement.update({ where: { id: existingBankId }, data });
    } else {
      await prisma.bankStatement.create({ data });
    }
    revalidatePath("/dashboard");
  }

  async function handleRequestEdit(formData: FormData) {
    "use server";
    const groupId = formData.get("groupId") as string;
    const reason = formData.get("reason") as string;
    await prisma.income.updateMany({ where: { groupId }, data: { status: "EDIT_REQUESTED", editReason: reason } });
    await prisma.expense.updateMany({ where: { groupId }, data: { status: "EDIT_REQUESTED", editReason: reason } });
    revalidatePath("/dashboard");
  }

  // --- NEW: Request Edit for Bank Statements ---
  async function handleRequestBankEdit(formData: FormData) {
    "use server";
    const id = formData.get("id") as string;
    const reason = formData.get("reason") as string;
    await prisma.bankStatement.update({ where: { id }, data: { status: "EDIT_REQUESTED", editReason: reason } });
    revalidatePath("/dashboard");
  }

  return (
    <div className="min-h-screen bg-zinc-950 p-8 text-zinc-100 font-sans selection:bg-emerald-500/30">
      <div className="max-w-[1400px] mx-auto">
        <header className="mb-10 border-b border-zinc-800 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-50 dark:text-zinc-50">AccuFlow Ledger</h1>
            <p className="mt-1 text-sm text-zinc-400">Active Viewport • <span className="text-zinc-200 font-medium">{name}</span></p>
          </div>
          <div className="flex items-center">
            <ThemeToggle />
            <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
              <button type="submit" className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors">Sign Out</button>
            </form>
          </div>
        </header>

        <ChurchClient 
          groupedLedger={groupedLedger} 
          bankStatements={mappedBankStatements} 
          isViewOnly={isViewOnly} 
          role={role}
          initialTotalIncome={totalIncome}
          initialTotalExpense={totalExpense}
          onBulkEntry={handleBulkEntry} 
          onBankStatement={handleBankStatement}
          onRequestEdit={handleRequestEdit} 
          onRequestBankEdit={handleRequestBankEdit} // Passed to Client
        />
      </div>
    </div>
  );
}