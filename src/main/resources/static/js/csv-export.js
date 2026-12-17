/**
 * Quantix Shared CSV Export Utility
 * RFC-4180 escaping, UTF-8 BOM for Excel, Blob download, and empty-dataset protection
 */
(function () {
    function escapeCell(value) {
        const str = value === null || value === undefined ? '' : String(value);
        const normalized = str.replace(/\r?\n/g, ' ').trim();
        return '"' + normalized.replace(/"/g, '""') + '"';
    }

    function exportRows(filename, headers, rows, options = {}) {
        const safeRows = Array.isArray(rows) ? rows : [];
        if (safeRows.length === 0) {
            if (typeof options.onEmpty === 'function') {
                options.onEmpty();
            } else {
                alert(options.emptyMessage || 'No records match the current filters to export.');
            }
            return false;
        }

        const lines = [];
        if (Array.isArray(headers) && headers.length > 0) {
            lines.push(headers.map(escapeCell).join(','));
        }
        safeRows.forEach(row => {
            lines.push((Array.isArray(row) ? row : []).map(escapeCell).join(','));
        });

        const csvText = '\uFEFF' + lines.join('\r\n');
        const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = filename && filename.endsWith('.csv') ? filename : ((filename || 'export') + '.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        if (typeof options.onSuccess === 'function') {
            options.onSuccess(safeRows.length);
        }
        return true;
    }

    window.QuantixCSV = {
        escapeCell,
        exportRows
    };
})();

