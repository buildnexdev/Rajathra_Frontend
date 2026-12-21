/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Default Footer for the Rajathra website
 * Edit Date: 2026-12-16
*/
import { COMPANY_NAME, COMPANY_TAGLINE } from '../../utils/brand';

export default function DefaultFooter() {
  // This is Used to Get the Current Year
  const year = new Date().getFullYear();

  return (
    <footer className="panel-footer">
      <div className="panel-footer-left">
        <strong>{COMPANY_NAME}</strong>
        <span>{COMPANY_TAGLINE}</span>
      </div>
      <div className="panel-footer-center">
        <span>© {year} {COMPANY_NAME}. All rights reserved.</span>
      </div>
      <div className="panel-footer-right">
        <span>
          Developed by :{' '}
          <a href="https://buildnexdev.in" target="_blank" rel="noreferrer">
            buildnexdev.in
          </a>
        </span>
      </div>
    </footer>
  );
}
