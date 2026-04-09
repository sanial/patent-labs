import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

interface ChartProps {
  type: 'bar' | 'line' | 'pie';
  title: string;
  data: any[];
}

const COLORS = ['#8AB4F8', '#C58AF9', '#81C995', '#F28B82', '#FDD663', '#78D9EC'];

export function ChartRenderer({ type, title, data }: ChartProps) {
  return (
    <div className="chart-container" style={{ 
      width: '100%', 
      height: '300px', 
      marginTop: '1.5rem',
      padding: '1rem',
      background: 'rgba(255, 255, 255, 0.03)',
      borderRadius: '12px',
      border: '1px solid rgba(255, 255, 255, 0.05)'
    }}>
      <h3 style={{ fontSize: '0.9rem', marginBottom: '1rem', opacity: 0.8, textAlign: 'center' }}>{title}</h3>
      <ResponsiveContainer width="100%" height="80%">
        {type === 'bar' && (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
            <XAxis dataKey="name" stroke="#9AA0A6" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke="#9AA0A6" fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip 
              contentStyle={{ background: '#1e1e1e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
              itemStyle={{ color: '#8AB4F8' }}
            />
            <Bar dataKey="value" fill="#8AB4F8" radius={[4, 4, 0, 0]} />
          </BarChart>
        )}
        {type === 'line' && (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
            <XAxis dataKey="name" stroke="#9AA0A6" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke="#9AA0A6" fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip 
              contentStyle={{ background: '#1e1e1e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
              itemStyle={{ color: '#8AB4F8' }}
            />
            <Line type="monotone" dataKey="value" stroke="#8AB4F8" strokeWidth={2} dot={{ fill: '#8AB4F8' }} />
          </LineChart>
        )}
        {type === 'pie' && (
          <PieChart>
            <Pie
              data={data}
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
            >
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ background: '#1e1e1e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
            />
            <Legend verticalAlign="bottom" height={36}/>
          </PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
