# Hotel Revenue Management System

A beginner-friendly browser project for managing hotel rooms, bookings, expenses and a basic financial summary.

## Files
- `index.html` – application pages and forms
- `styles.css` – responsive design and dark mode
- `app.js` – room, booking, expense, report and browser-storage logic

## Run in VS Code (no Python or npm required)
1. Extract `Hotel-Revenue-Management-System.zip` to a folder on your computer.
2. Open VS Code.
3. Select **File → Open Folder** and choose the extracted `Hotel-Revenue-Management-System` folder.
4. In VS Code, open `index.html`.
5. If Live Server is installed, right-click `index.html` and choose **Open with Live Server**.
6. If Live Server is not installed, open the folder in File Explorer and double-click `index.html` to run it in your browser.

## Features
- Dashboard with paid revenue, expenses, net profit and room occupancy
- Add rooms and change room status
- Create bookings and mark payments as paid
- Add and delete expenses
- Financial summary, print report and CSV export
- Light/dark theme
- Saves demo records in the browser's localStorage

## Demo logins
This version does not require a login.

## Important project note
This ZIP is a complete **frontend demonstration**. It saves data in the browser on the same computer/browser. It does not connect to PostgreSQL or a cloud database, and it is not a multi-user production backend. A database/API backend can be added as a separate integration step.

## Reset demo data
To clear saved browser data, open the browser developer tools → Console and run:
`localStorage.removeItem('hotelRevenueData'); location.reload();`
