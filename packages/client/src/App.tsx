import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

function App() {
   const [message, setMessage] = useState('');
   useEffect(() => {
      fetch('/api/hello')
         .then((res) => res.json()) //you are returning the data to the next function
         .then((data) => setMessage(data.message)); //data consists of res.json(
   }, []);

   return (
      <div className="p-4">
         <p className="font-bold text-3xl">{message}</p>
         <Button variant="default">Button</Button>
      </div>
   );
}

export default App;
