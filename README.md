# SpendWise

A MERN expense tracker that helps you record daily spending and see where your money goes.

## Features
- Sign up, log in, log out and password reset
- Add, edit and delete your own expenses
- Dashboard with total, today's and monthly spending
- Category pie chart and last-7-days bar chart
- Search, filter by category or month, and sort
- Export transactions to CSV

## Technologies
- **Frontend:** React, Vite, Axios, Recharts, Lucide icons
- **Backend:** Node.js, Express, JSON Web Tokens, bcryptjs, Nodemailer
- **Database:** MongoDB with Mongoose

## Architecture
React app → REST API (Express) → MongoDB

- `frontend/src`: `App.jsx` (dashboard and transactions), `Auth.jsx` (login, signup, reset)
- `backend/server.js`: database models, authentication and expense APIs
- Passwords are hashed with bcrypt. Expense APIs require a token that lasts 7 days.

## Setup
You need Node.js 20.19 or newer and MongoDB (local or Atlas).

```bash
git clone https://github.com/gauri190/spendwise.git
cd spendwise
```

Create `backend/.env`:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/spendwise
JWT_SECRET=replace_with_a_long_random_string
APP_URL=http://localhost:5173
EXPOSE_RESET_LINK=false
```

## Run
Terminal 1:

```bash
cd backend
npm install
npm start
```

Terminal 2:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

Without email (SMTP) settings, the password reset link is printed in the backend terminal.

## Screenshots
![Login](screenshots/login.png)
![Dashboard](screenshots/dashboard.png)
![Charts](screenshots/charts.png)
![Transactions](screenshots/transactions.png)

## Testing
| Workflow | Result |
|---|---|
| Sign up and log in |Make a new account, log out, log in| Passed |
| Wrong password is rejected |Log in with a wrong password| Passed, error shown |
| Add, edit and delete an expense |Do all three with one expense|Passed
| Empty title or negative amount is rejected | Save with no title, then amount -5 | Passed, not saved
| One user cannot see another user's expenses | Log in with a second account | Passed, expenses not visible
| Password reset | Open the reset link, set a new password, log in| Passed locally

## Known limitations
- The login token is stored in `localStorage`.
- The API accepts requests from any origin (CORS is open).
- There is no rate limiting on login or password reset.

- Reset emails need SMTP settings.

## AI development experience
I used the Code0 (CodeZero) VS Code extension to TO FILL.

| Task | What I asked | How Code0 helped | What I verified | Outcome |
|---|---|---|---|---|
| 1 | Add missing styles in auth.css | Found the unstyled classes and added CSS | Checked the login and reset screens | Buttons now match the design |
| 2 | Explain signup and login | Explained the flow file by file | Checked bcrypt hashing and 7-day token in server.js | I can explain how login works |
| 3 | Check the expense APIs in Backend/server.js for missing validation | Does not change the code| Passed
