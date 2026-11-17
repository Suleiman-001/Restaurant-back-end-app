import { useState } from 'react'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  async function handleClick() {
    const accToken = new Headers();
    accToken.append("x-access-token", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZhYjI2Zjg4NWM1OTk0ZjBhZWI0YTEzZSIsImlhdCI6MTc5NDY1NjUwNywiZXhwIjoxNzk0NzQyOTA3fQ.AJ5u0d1x7q_0Br3P4DdDZqM97T4N6ypOnUgtmcXD6gM");
    const res = await fetch('/api/reservation', {
      method: 'GET',
      headers: accToken
    });
    console.log('headers and status', res.status, res.headers.get('content-type'));
    const text = await res.text();
    console.log(text);
  }


  return (
    <>
      <button onClick={handleClick}>Click me</button>
    </>
  )
}

export default App
