import { useState } from 'react';
import { money, type FinanceData } from './finance-data';
import { investmentTaxReport } from './investment-tax-report';
import './investment-tax.css';

const dateLabel = (date: string) => date.split('-').reverse().join('/');
const quantity = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 });
const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, useGrouping: false });
const guidance = 'Material de conferência. Valide os dados com os informes oficiais e as regras da Receita Federal.';

type Column = { label: string; numeric?: boolean };
type Row = { id: string; cells: string[]; exportCells?: string[] };

function TaxTable({ title, columns, rows, empty }: { title: string; columns: Column[]; rows: Row[]; empty: string }) {
  if (!rows.length) return <p>{empty}</p>;
  return <div className="investment-tax-table" tabIndex={0} role="region" aria-label={title}>
    <table>
      <thead><tr>{columns.map(column => <th key={column.label} scope="col" className={column.numeric ? 'numeric' : undefined}>{column.label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>{row.cells.map((cell, index) => <td key={columns[index].label} className={columns[index].numeric ? 'numeric' : undefined}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

function csvCell(value: string) {
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function InvestmentTaxScreen({ data, onBack }: { data: FinanceData; onBack: () => void }) {
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
  const currentYear = Number(today.slice(0, 4));
  const baselineYear = Number(data.balanceDate?.slice(0, 4));
  const firstYear = (data.investmentOperations ?? []).reduce((earliest, operation) => {
    const recordedYear = Number(operation.date.slice(0, 4));
    return recordedYear >= 1900 ? Math.min(earliest, recordedYear) : earliest;
  }, baselineYear >= 1900 ? Math.min(currentYear - 1, baselineYear) : currentYear - 1);
  const [year, setYear] = useState(currentYear - 1);
  const [error, setError] = useState('');
  const report = investmentTaxReport(data, year, today);
  const title = 'Imposto de Renda · ' + year;
  const period = 'Posições em ' + dateLabel(report.cutoff) + (year === currentYear ? ' (ano em andamento)' : '');
  const sections: { title: string; columns: Column[]; rows: Row[]; empty: string }[] = [
    {
      title: period,
      columns: [{ label: 'Ativo' }, { label: 'Instituição' }, { label: 'Quantidade', numeric: true }, { label: 'Custo registrado (R$)', numeric: true }],
      rows: report.positions.map(item => ({
        id: item.id,
        cells: [item.ticker, item.broker, quantity.format(item.quantity), item.costValueBrl > 0 ? money(item.costValueBrl) : 'A confirmar'],
        exportCells: [item.ticker, item.broker, String(item.quantity).replace('.', ','), item.costValueBrl > 0 ? number.format(item.costValueBrl / 100) : ''],
      })),
      empty: 'Nenhuma posição reconstruída para esta data.',
    },
    {
      title: 'Rendimentos registrados',
      columns: [{ label: 'Data' }, { label: 'Ativo' }, { label: 'Tipo' }, { label: 'Instituição' }, { label: 'Moeda' }, { label: 'Valor registrado', numeric: true }],
      rows: report.income.map(item => {
        const cells = [dateLabel(item.date), item.ticker, item.label, item.broker, item.currency];
        return { id: item.id, cells: [...cells, money(item.amountCents, item.currency)], exportCells: [...cells, number.format(item.amountCents / 100)] };
      }),
      empty: 'Nenhum rendimento registrado no período.',
    },
  ];
  if (report.legacy.length) {
    sections.push({
      title: 'Posições importadas com data-base pendente',
      columns: [{ label: 'Ativo' }, { label: 'Instituição' }],
      rows: report.legacy.map(item => ({ id: item.id, cells: [item.ticker, item.broker] })),
      empty: '',
    });
  }

  const costNote = (report.baselineDate
    ? 'A reconstrução inclui posições do backup de ' + dateLabel(report.baselineDate) + '. '
    : 'O custo registrado é reconstruído pelo histórico da carteira. ')
    + 'Valor de mercado na data de corte fica indisponível neste relatório.';

  function exportCsv() {
    const lines = [[title], [guidance], [costNote]];
    for (const section of sections) lines.push([], [section.title], section.columns.map(column => column.label), ...section.rows.map(row => row.exportCells ?? row.cells));
    lines.push([], ['Pendências'], ...report.issues.map(issue => [issue]));
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.map(line => line.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tuudo-imposto-de-renda-' + year + '.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportPdf() {
    setError('');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF();
      let y = 18;
      function write(text: string, size = 10) {
        pdf.setFontSize(size);
        for (const line of pdf.splitTextToSize(text, 178) as string[]) {
          if (y > 278) {
            pdf.addPage();
            y = 18;
          }
          pdf.text(line, 16, y);
          y += size >= 14 ? 8 : 5;
        }
      }
      write(title, 18);
      write(guidance);
      write(costNote);
      for (const section of sections) {
        y += 5;
        write(section.title, 14);
        if (section.rows.length) write(section.columns.map(column => column.label).join(' | '));
        if (!section.rows.length) write(section.empty);
        for (const row of section.rows) write(row.cells.join(' | '));
      }
      y += 5;
      write('Pendências', 14);
      for (const issue of report.issues) write(issue);
      pdf.save('tuudo-imposto-de-renda-' + year + '.pdf');
    } catch {
      setError('O PDF não pôde ser gerado. Tente novamente.');
    }
  }

  return <section className="investments-screen investment-tax" aria-labelledby="investment-tax-title">
    <div className="panel investment-panel">
      <button className="capture" type="button" onClick={onBack}>Voltar à carteira</button>
      <h2 id="investment-tax-title">Imposto de Renda</h2>
      <p>{guidance}</p>
      <div className="investment-tax-controls">
        <label>Ano-calendário <select value={year} onChange={event => setYear(Number(event.target.value))}>
          {Array.from({ length: currentYear - firstYear + 1 }, (_, index) => currentYear - index)
            .map(option => <option key={option} value={option}>{option}</option>)}
        </select></label>
        <button className="capture" type="button" onClick={() => void exportPdf()}>Exportar PDF</button>
        <button className="capture" type="button" onClick={exportCsv}>Exportar planilha CSV</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
    {sections.map(section => <section className="panel investment-panel" key={section.title}>
      <h3>{section.title}</h3>
      {section.title === period && <p>{costNote}</p>}
      <TaxTable {...section}/>
    </section>)}
    <section className="panel investment-panel">
      <h3>Pendências de conferência</h3>
      <ul>{report.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>
    </section>
  </section>;
}
