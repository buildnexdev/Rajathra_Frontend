import PageHeader from '../../../../../components/panel/PageHeader';
import type { ReportHeaderProps } from './reportUi.types';

export default function ReportHeader({
  title,
  subtitle,
  icon,
  search,
  onSearchChange,
  onSearchSubmit,
  searchPlaceholder = 'Search…',
  filterCount = 0,
  onOpenFilters,
  downloadOpen: _downloadOpen,
  onToggleDownload: _onToggleDownload,
  downloadRef: _downloadRef,
  onExcel,
  onCsv,
  onPdf,
  onPrint,
  onClearAll,
  clearDisabled,
  extraActions,
  showDatePeriod,
  datePeriod,
  onDatePeriodChange,
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
}: ReportHeaderProps) {
  return (
    <PageHeader
      title={title}
      icon={icon || null}
      subtitle={subtitle}
      searchValue={search}
      onSearchChange={onSearchChange}
      onSearchSubmit={onSearchSubmit}
      searchPlaceholder={searchPlaceholder}
      showSearch
      showDatePeriod={showDatePeriod}
      datePeriod={datePeriod}
      onDatePeriodChange={onDatePeriodChange}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDateFromChange={onDateFromChange}
      onDateToChange={onDateToChange}
      showFilter={Boolean(onOpenFilters)}
      filterCount={filterCount}
      onFilter={onOpenFilters}
      showExport
      exportLabel="Export"
      exportHandlers={{
        onExcel,
        onCsv,
        onPdf,
        onPrint,
      }}
      extraActions={
        <>
          {onClearAll && (
            <button
              type="button"
              className="panel-page-header-btn"
              onClick={onClearAll}
              disabled={clearDisabled}
              title="Clear all"
            >
              Clear
            </button>
          )}
          {extraActions}
        </>
      }
    />
  );
}
